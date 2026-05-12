/**
 * McpServer factory. Builds the server and registers all tools.
 *
 * Pure factory. Does not connect to a transport. The transport-specific
 * entry points in src/transports/ do that.
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  CreateNoteSchema,
  GetNoteSchema,
  UpdateNoteSchema,
  DeleteNoteSchema,
  SearchNotesSchema,
  ListTagsSchema,
} from "./schemas/notes.js";
import {
  handleCreate,
  handleGet,
  handleUpdate,
  handleDelete,
  handleSearch,
  handleListTags,
} from "./tools/notes.js";
import { SERVER_NAME, SERVER_VERSION } from "./constants.js";

export function buildServer(): McpServer {
  const server = new McpServer({
    name: SERVER_NAME,
    version: SERVER_VERSION,
  });

  // Read-first ordering. Search and list are first because they are the most
  // common starting points for the model.

  server.registerTool(
    "notes_search",
    {
      title: "Search notes",
      description: `Search notes by text query and optional tag filter.

Args
  - query (string, optional). Full-text query against title and body. Omit to
    list everything (optionally filtered by tag).
  - tag (string, optional). Only return notes that have this tag.
  - limit (number, optional). 1 to 100. Default 20.
  - offset (number, optional). Default 0. Use for pagination.
  - response_format ('markdown'|'json', optional). Default 'markdown'.

Returns
  Markdown summary or JSON with { items, total, has_more, next_offset }.
  Each item has id, title, body, tags, created_at, updated_at.

Use this to discover existing notes before creating a new one. Always start
here when the user asks "do I have a note about ...".`,
      inputSchema: SearchNotesSchema.shape,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    handleSearch
  );

  server.registerTool(
    "notes_list_tags",
    {
      title: "List all tags",
      description: `Return every tag in use, along with the number of notes per tag.

Returns
  Markdown list and structured array of { tag, count }.

Useful for browsing the corpus or when the user asks "what kinds of notes do I have".`,
      inputSchema: ListTagsSchema.shape,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    handleListTags
  );

  server.registerTool(
    "notes_get",
    {
      title: "Get a note by ID",
      description: `Fetch the full body and metadata for a single note.

Args
  - id (integer, required). Note ID from a search result.

Returns
  Markdown formatted note with title, tags, dates, and full body.

Use this after notes_search to read a specific note in full.`,
      inputSchema: GetNoteSchema.shape,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    handleGet
  );

  server.registerTool(
    "notes_create",
    {
      title: "Create a new note",
      description: `Create a new note with title, body, and optional tags.

Args
  - title (string, required). 1 to 200 chars.
  - body (string, optional). Markdown supported. Up to 50000 chars.
  - tags (string[], optional). Up to 20 tags. Alphanumeric and dashes only.

Returns
  Confirmation with the new note's ID.

Tags are lowercased on insert. Duplicate tags on the same note are ignored.`,
      inputSchema: CreateNoteSchema.shape,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    handleCreate
  );

  server.registerTool(
    "notes_update",
    {
      title: "Update an existing note",
      description: `Partial update of a note. Any field omitted is left unchanged.

Args
  - id (integer, required). Note ID.
  - title (string, optional). New title.
  - body (string, optional). New body. Replaces existing body entirely.
  - tags (string[], optional). New full tag set. Replaces all existing tags.

Returns
  The updated note.

To append to a body, first call notes_get, then call notes_update with the
combined text.`,
      inputSchema: UpdateNoteSchema.shape,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    handleUpdate
  );

  server.registerTool(
    "notes_delete",
    {
      title: "Delete a note",
      description: `Permanently delete a note and its tags.

Args
  - id (integer, required). Note ID to delete.

Returns
  Confirmation.

This action cannot be undone. The host should confirm with the user before
calling.`,
      inputSchema: DeleteNoteSchema.shape,
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    handleDelete
  );

  return server;
}
