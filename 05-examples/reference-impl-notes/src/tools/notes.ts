/**
 * Notes tool handlers. Pure functions over the db layer plus formatting.
 *
 * Each handler returns a `{ content, structuredContent? }` shape ready for the
 * MCP SDK. Errors are caught and converted to `isError: true` text responses.
 */

import {
  CreateNoteSchema,
  GetNoteSchema,
  UpdateNoteSchema,
  DeleteNoteSchema,
  SearchNotesSchema,
  type CreateNoteInput,
  type GetNoteInput,
  type UpdateNoteInput,
  type DeleteNoteInput,
  type SearchNotesInput,
} from "../schemas/notes.js";
import * as db from "../services/db.js";
import { toolError, describeError, type ToolResult } from "../services/errors.js";
import { CHARACTER_LIMIT } from "../constants.js";
import type { Note } from "../services/db.js";

// --- Helpers --------------------------------------------------------------

function formatNoteMarkdown(n: Note): string {
  const tags = n.tags.length ? `\n**Tags.** ${n.tags.map((t) => `\`${t}\``).join(" ")}` : "";
  return (
    `# ${n.title} (#${n.id})\n` +
    `Updated. ${n.updated_at}. Created. ${n.created_at}.` +
    tags +
    `\n\n${n.body}`
  );
}

function truncate(text: string, label: string): string {
  if (text.length <= CHARACTER_LIMIT) return text;
  return (
    text.slice(0, CHARACTER_LIMIT) +
    `\n\n[Truncated. ${label} exceeded ${CHARACTER_LIMIT} chars.]`
  );
}

// --- Handlers -------------------------------------------------------------

export async function handleCreate(raw: unknown): Promise<ToolResult> {
  try {
    const params = CreateNoteSchema.parse(raw) as CreateNoteInput;
    const note = db.createNote(params);
    return {
      content: [{ type: "text" as const, text: `Created note #${note.id}. "${note.title}".` }],
      structuredContent: note,
    };
  } catch (err) {
    return toolError(describeError(err));
  }
}

export async function handleGet(raw: unknown): Promise<ToolResult> {
  try {
    const params = GetNoteSchema.parse(raw) as GetNoteInput;
    const note = db.getNote(params.id);
    return {
      content: [{ type: "text" as const, text: truncate(formatNoteMarkdown(note), "Note body") }],
      structuredContent: note,
    };
  } catch (err) {
    return toolError(describeError(err));
  }
}

export async function handleUpdate(raw: unknown): Promise<ToolResult> {
  try {
    const params = UpdateNoteSchema.parse(raw) as UpdateNoteInput;
    const { id, ...patch } = params;
    const note = db.updateNote(id, patch);
    return {
      content: [{ type: "text" as const, text: `Updated note #${note.id}.` }],
      structuredContent: note,
    };
  } catch (err) {
    return toolError(describeError(err));
  }
}

export async function handleDelete(raw: unknown): Promise<ToolResult> {
  try {
    const params = DeleteNoteSchema.parse(raw) as DeleteNoteInput;
    db.deleteNote(params.id);
    return {
      content: [{ type: "text" as const, text: `Deleted note #${params.id}.` }],
      structuredContent: { id: params.id, deleted: true },
    };
  } catch (err) {
    return toolError(describeError(err));
  }
}

export async function handleSearch(raw: unknown): Promise<ToolResult> {
  try {
    const params = SearchNotesSchema.parse(raw) as SearchNotesInput;
    const result = db.searchNotes({
      query: params.query,
      tag: params.tag,
      limit: params.limit,
      offset: params.offset,
    });

    if (!result.items.length) {
      const hint = params.query
        ? `No notes matched '${params.query}'${params.tag ? ` with tag '${params.tag}'` : ""}.`
        : params.tag
        ? `No notes have the tag '${params.tag}'.`
        : "No notes yet. Create one with notes_create.";
      return {
        content: [{ type: "text" as const, text: hint }],
        structuredContent: result,
      };
    }

    let text: string;
    if (params.response_format === "json") {
      text = JSON.stringify(result, null, 2);
    } else {
      const lines = [
        `# Notes`,
        `Showing ${result.items.length} of ${result.total}. Offset ${params.offset}.`,
        params.query ? `Query. \`${params.query}\`` : "",
        params.tag ? `Tag. \`${params.tag}\`` : "",
        "",
      ].filter(Boolean);
      for (const n of result.items) {
        const preview = n.body.slice(0, 200).replace(/\s+/g, " ").trim();
        lines.push(
          `## #${n.id} ${n.title}`,
          `Updated. ${n.updated_at}` + (n.tags.length ? `. Tags. ${n.tags.join(", ")}` : ""),
          preview ? `> ${preview}${n.body.length > 200 ? "..." : ""}` : "",
          ""
        );
      }
      if (result.has_more) {
        lines.push(`More available. Call again with offset=${result.next_offset}.`);
      }
      text = lines.join("\n");
    }

    return {
      content: [{ type: "text" as const, text: truncate(text, "Notes list") }],
      structuredContent: result,
    };
  } catch (err) {
    return toolError(describeError(err));
  }
}

export async function handleListTags(): Promise<ToolResult> {
  try {
    const tags = db.listTags();
    if (!tags.length) {
      return {
        content: [{ type: "text" as const, text: "No tags yet." }],
        structuredContent: { tags: [] },
      };
    }
    const text = [
      "# Tags",
      ...tags.map((t) => `- \`${t.tag}\` (${t.count})`),
    ].join("\n");
    return {
      content: [{ type: "text" as const, text }],
      structuredContent: { tags },
    };
  } catch (err) {
    return toolError(describeError(err));
  }
}
