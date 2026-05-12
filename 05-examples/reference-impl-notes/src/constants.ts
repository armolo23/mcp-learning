export const SERVER_NAME = "notes-mcp-server";
export const SERVER_VERSION = "0.1.0";

export const CHARACTER_LIMIT = 25_000;

export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;

export const HTTP_PORT = parseInt(process.env.PORT ?? "3000", 10);
export const HTTP_BIND = process.env.HTTP_BIND ?? "127.0.0.1";

export const DB_PATH = process.env.NOTES_DB_PATH ?? "./notes.db";

// Allowed origins for the HTTP transport. Required by the MCP spec to defend
// against DNS rebinding. Comma-separated list in env, falls back to a small
// default set for local dev.
export const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS ??
  "http://localhost,https://claude.ai,https://app.cursor.so")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
