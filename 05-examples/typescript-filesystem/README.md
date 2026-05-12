# typescript-filesystem

A sandboxed filesystem MCP server. Every operation is constrained to a single root directory passed at startup. Demonstrates path validation, multiple coordinated tools, and real security concerns.

## Tools

- `fs_list_directory` (path, limit, offset). Paginated list of directory entries.
- `fs_read_file` (path, encoding, max_bytes). Read text or base64 binary.
- `fs_stat` (path). Metadata for a single path.
- `fs_search_filename` (query, path, limit). Recursive name search.

All read-only. No mutations. Add write tools yourself only if you understand the risks.

## Run

```bash
npm install
npm run build
node dist/index.js /path/to/safe/dir
```

The first CLI argument is the sandbox root. The server refuses to access anything outside it.

Test in the Inspector.

```bash
npm run build
npx @modelcontextprotocol/inspector node dist/index.js /tmp/my-sandbox
```

## Add to Claude Code

```bash
claude mcp add fs-sandbox --scope user -- node /absolute/path/to/typescript-filesystem/dist/index.js /Users/you/Documents/safe-area
```

Then ask the agent to list files, read a specific one, or search for a name.

## Security model

This server demonstrates the path-traversal defense.

```typescript
function resolveInsideSandbox(userPath: string): string {
  if (path.isAbsolute(userPath)) throw new Error("Path must be relative");
  const resolved = path.resolve(SANDBOX_ROOT, userPath);
  const rel = path.relative(SANDBOX_ROOT, resolved);
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new Error("Path escapes sandbox");
  }
  return resolved;
}
```

Every tool calls `resolveInsideSandbox` before any filesystem operation. A request like `path: "../../../etc/passwd"` resolves to outside the root, the relative path starts with `..`, and the call is rejected before it can touch the filesystem.

The official `@modelcontextprotocol/server-filesystem` uses the same pattern but with more features (write tools, glob matching, etc).

## What this demonstrates

- Path-traversal defense done correctly.
- Multiple read tools designed to compose (list -> stat -> read, or search -> read).
- Pagination on every list operation. Default 100, max 500. Larger requests rejected.
- Truncation on file reads. Default 500 KB max. Truncated responses include a "Truncated" notice with the original size.
- Structured errors. Every catch path returns `{ isError: true, content: [...] }`.
- Both content (markdown for the model) and structuredContent (typed data for the host).
