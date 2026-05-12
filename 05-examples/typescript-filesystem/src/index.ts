#!/usr/bin/env node
/**
 * filesystem-mcp-server. A sandboxed filesystem MCP server in TypeScript.
 *
 * Restricts every operation to a single root directory passed as a CLI arg.
 * Demonstrates path validation against directory traversal, multi-tool
 * design, error handling, and pagination.
 *
 * Usage.
 *   node dist/index.js /path/to/sandbox/root
 *
 * The first CLI arg is the sandbox root. All tool operations are constrained
 * to that subtree. Paths that would escape the root are rejected.
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { promises as fs } from "node:fs";
import * as path from "node:path";

// --- Sandbox root ----------------------------------------------------------

const rootArg = process.argv[2];
if (!rootArg) {
  console.error(
    "Error. Provide a sandbox root as the first argument.\n" +
      "Usage. node dist/index.js /path/to/sandbox/root"
  );
  process.exit(1);
}

const SANDBOX_ROOT = path.resolve(rootArg);

async function ensureRootExists() {
  try {
    const stat = await fs.stat(SANDBOX_ROOT);
    if (!stat.isDirectory()) {
      console.error(`Error. Sandbox root is not a directory. ${SANDBOX_ROOT}`);
      process.exit(1);
    }
  } catch {
    console.error(`Error. Sandbox root does not exist. ${SANDBOX_ROOT}`);
    process.exit(1);
  }
}

// --- Path validation -------------------------------------------------------

/**
 * Resolve a user-provided relative path against the sandbox root and verify
 * that the resolved path stays inside the root. Defends against ".." and
 * absolute-path traversal.
 */
function resolveInsideSandbox(userPath: string): string {
  // Reject empty or whitespace-only paths.
  if (!userPath.trim()) {
    throw new Error("Path cannot be empty.");
  }
  // Reject explicit absolute paths. Force everything to be relative to root.
  if (path.isAbsolute(userPath)) {
    throw new Error(
      `Path must be relative to the sandbox root. Got absolute path '${userPath}'.`
    );
  }
  const resolved = path.resolve(SANDBOX_ROOT, userPath);
  const rel = path.relative(SANDBOX_ROOT, resolved);
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new Error(`Path '${userPath}' escapes the sandbox root.`);
  }
  return resolved;
}

// --- Schemas --------------------------------------------------------------

const ListInputSchema = z
  .object({
    path: z
      .string()
      .default(".")
      .describe("Directory to list, relative to sandbox root. Default '.' for root."),
    limit: z
      .number()
      .int()
      .min(1)
      .max(500)
      .default(100)
      .describe("Maximum entries to return. Default 100."),
    offset: z
      .number()
      .int()
      .min(0)
      .default(0)
      .describe("Number of entries to skip for pagination. Default 0."),
  })
  .strict();

const ReadInputSchema = z
  .object({
    path: z
      .string()
      .describe("File to read, relative to sandbox root."),
    encoding: z
      .enum(["utf8", "base64"])
      .default("utf8")
      .describe("Encoding for the returned content. 'utf8' for text, 'base64' for binary."),
    max_bytes: z
      .number()
      .int()
      .min(1)
      .max(5_000_000)
      .default(500_000)
      .describe("Maximum bytes to read. Default 500 KB. Larger files are truncated."),
  })
  .strict();

const StatInputSchema = z
  .object({
    path: z.string().describe("Path to stat, relative to sandbox root."),
  })
  .strict();

const SearchInputSchema = z
  .object({
    query: z
      .string()
      .min(1)
      .max(200)
      .describe("Substring to search for in filenames"),
    path: z
      .string()
      .default(".")
      .describe("Subdirectory to search within. Default '.' for entire root."),
    limit: z
      .number()
      .int()
      .min(1)
      .max(200)
      .default(50)
      .describe("Maximum matches to return"),
  })
  .strict();

// --- Helpers --------------------------------------------------------------

interface DirEntry {
  name: string;
  path: string;
  type: "file" | "directory" | "other";
  size?: number;
}

async function listDir(absDir: string, relBase: string): Promise<DirEntry[]> {
  const entries = await fs.readdir(absDir, { withFileTypes: true });
  return Promise.all(
    entries.map(async (ent) => {
      const absChild = path.join(absDir, ent.name);
      const relChild = path.posix.join(relBase, ent.name);
      let type: DirEntry["type"] = "other";
      let size: number | undefined;
      if (ent.isFile()) {
        type = "file";
        try {
          size = (await fs.stat(absChild)).size;
        } catch {
          // ignore
        }
      } else if (ent.isDirectory()) {
        type = "directory";
      }
      return { name: ent.name, path: relChild, type, size };
    })
  );
}

async function searchByName(absDir: string, relBase: string, query: string, limit: number) {
  const lower = query.toLowerCase();
  const results: DirEntry[] = [];
  const stack: Array<{ abs: string; rel: string }> = [{ abs: absDir, rel: relBase }];
  while (stack.length && results.length < limit) {
    const { abs, rel } = stack.pop()!;
    let entries: import("node:fs").Dirent[];
    try {
      entries = await fs.readdir(abs, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const ent of entries) {
      const childAbs = path.join(abs, ent.name);
      const childRel = path.posix.join(rel, ent.name);
      if (ent.name.toLowerCase().includes(lower)) {
        results.push({
          name: ent.name,
          path: childRel,
          type: ent.isDirectory() ? "directory" : ent.isFile() ? "file" : "other",
        });
        if (results.length >= limit) break;
      }
      if (ent.isDirectory()) {
        stack.push({ abs: childAbs, rel: childRel });
      }
    }
  }
  return results;
}

function errorText(msg: string) {
  return { content: [{ type: "text" as const, text: `Error. ${msg}` }], isError: true };
}

// --- Server ---------------------------------------------------------------

const server = new McpServer({
  name: "filesystem-mcp-server",
  version: "0.1.0",
});

server.registerTool(
  "fs_list_directory",
  {
    title: "List directory contents",
    description: `List entries in a directory under the sandbox root.

Args
  - path (string). Relative to sandbox root. Default '.'.
  - limit (number). 1 to 500. Default 100.
  - offset (number). Default 0.

Returns
  Markdown table with name, type, size, and pagination metadata.

Use this to discover what files exist before reading them.`,
    inputSchema: ListInputSchema.shape,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  async ({ path: relPath, limit, offset }) => {
    try {
      const abs = resolveInsideSandbox(relPath);
      const stat = await fs.stat(abs);
      if (!stat.isDirectory()) {
        return errorText(`'${relPath}' is not a directory.`);
      }
      const all = await listDir(abs, relPath === "." ? "" : relPath);
      all.sort((a, b) => a.name.localeCompare(b.name));
      const page = all.slice(offset, offset + limit);
      const lines = [
        `# Directory: ${relPath}`,
        `Total entries. ${all.length}. Showing ${page.length} (offset ${offset}).`,
        "",
        "| Name | Type | Size |",
        "|------|------|------|",
        ...page.map((e) => `| ${e.name} | ${e.type} | ${e.size ?? "-"} |`),
      ];
      if (offset + page.length < all.length) {
        lines.push("", `More entries available. Call again with offset=${offset + page.length}.`);
      }
      return {
        content: [{ type: "text", text: lines.join("\n") }],
        structuredContent: {
          path: relPath,
          total: all.length,
          count: page.length,
          offset,
          has_more: offset + page.length < all.length,
          next_offset: offset + page.length < all.length ? offset + page.length : null,
          entries: page,
        },
      };
    } catch (err) {
      return errorText(err instanceof Error ? err.message : String(err));
    }
  }
);

server.registerTool(
  "fs_read_file",
  {
    title: "Read file contents",
    description: `Read the contents of a file under the sandbox root.

Args
  - path (string, required). Relative to sandbox root.
  - encoding (string, optional). 'utf8' (default) or 'base64'.
  - max_bytes (number, optional). Default 500000. Files larger than this are
    truncated and a notice is added.

Returns
  The file contents. For utf8, returned as plain text. For base64, returned
  as a base64-encoded string in structuredContent.

Use 'base64' for binary files like images. Use 'utf8' for text.`,
    inputSchema: ReadInputSchema.shape,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  async ({ path: relPath, encoding, max_bytes }) => {
    try {
      const abs = resolveInsideSandbox(relPath);
      const stat = await fs.stat(abs);
      if (!stat.isFile()) return errorText(`'${relPath}' is not a file.`);
      const buf = await fs.readFile(abs);
      const truncated = buf.length > max_bytes;
      const slice = truncated ? buf.subarray(0, max_bytes) : buf;
      const text = encoding === "utf8" ? slice.toString("utf8") : slice.toString("base64");
      const notice = truncated
        ? `\n\n[Truncated. Showing first ${max_bytes} of ${buf.length} bytes.]`
        : "";
      return {
        content: [{ type: "text", text: text + notice }],
        structuredContent: {
          path: relPath,
          encoding,
          bytes: slice.length,
          total_bytes: buf.length,
          truncated,
          content: text,
        },
      };
    } catch (err) {
      return errorText(err instanceof Error ? err.message : String(err));
    }
  }
);

server.registerTool(
  "fs_stat",
  {
    title: "Get path metadata",
    description: `Return metadata for a path (size, type, modified time).

Args
  - path (string, required). Relative to sandbox root.

Returns
  JSON-ish structured data with type, size, and timestamps.`,
    inputSchema: StatInputSchema.shape,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  async ({ path: relPath }) => {
    try {
      const abs = resolveInsideSandbox(relPath);
      const s = await fs.stat(abs);
      const info = {
        path: relPath,
        type: s.isFile() ? "file" : s.isDirectory() ? "directory" : "other",
        size: s.size,
        modified: s.mtime.toISOString(),
        accessed: s.atime.toISOString(),
      };
      const text =
        `# Path: ${relPath}\n` +
        `- Type. ${info.type}\n` +
        `- Size. ${info.size} bytes\n` +
        `- Modified. ${info.modified}\n` +
        `- Accessed. ${info.accessed}`;
      return {
        content: [{ type: "text", text }],
        structuredContent: info,
      };
    } catch (err) {
      return errorText(err instanceof Error ? err.message : String(err));
    }
  }
);

server.registerTool(
  "fs_search_filename",
  {
    title: "Search for files by name",
    description: `Recursively search filenames for a substring match.

Args
  - query (string, required). Substring to search for. Case-insensitive.
  - path (string, optional). Subdirectory to search. Default '.'.
  - limit (number, optional). Max matches. Default 50.

Returns
  Markdown list of matching paths plus structured array.

Use this when you need to find a file but don't know its exact path.`,
    inputSchema: SearchInputSchema.shape,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  async ({ query, path: relPath, limit }) => {
    try {
      const abs = resolveInsideSandbox(relPath);
      const stat = await fs.stat(abs);
      if (!stat.isDirectory()) return errorText(`'${relPath}' is not a directory.`);
      const results = await searchByName(
        abs,
        relPath === "." ? "" : relPath,
        query,
        limit
      );
      if (!results.length) {
        return {
          content: [{ type: "text", text: `No filenames matched '${query}' in '${relPath}'.` }],
          structuredContent: { query, results: [] },
        };
      }
      const text = [
        `# Search results for '${query}' under '${relPath}'`,
        `Showing ${results.length} match${results.length === 1 ? "" : "es"}.`,
        "",
        ...results.map((r) => `- \`${r.path}\` (${r.type})`),
      ].join("\n");
      return {
        content: [{ type: "text", text }],
        structuredContent: { query, count: results.length, results },
      };
    } catch (err) {
      return errorText(err instanceof Error ? err.message : String(err));
    }
  }
);

// --- Run ------------------------------------------------------------------

async function main() {
  await ensureRootExists();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`filesystem-mcp-server running. Sandbox root: ${SANDBOX_ROOT}`);
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
