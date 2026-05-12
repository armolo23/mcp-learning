/**
 * SQLite layer. Pure data access. No MCP knowledge.
 *
 * Uses better-sqlite3 because it is synchronous, fast, and simple. For a real
 * production server with concurrent writers you might switch to a postgres
 * pool, but for a single-instance reference server SQLite is perfect.
 */

import Database from "better-sqlite3";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { NotFoundError, ValidationError } from "./errors.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

export interface Note {
  [x: string]: unknown;
  id: number;
  title: string;
  body: string;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface ListResult<T> {
  [x: string]: unknown;
  items: T[];
  total: number;
  has_more: boolean;
  next_offset: number | null;
}

let _db: Database.Database | null = null;

export function getDb(path?: string): Database.Database {
  if (_db) return _db;
  const dbPath = path ?? process.env.NOTES_DB_PATH ?? "./notes.db";
  _db = new Database(dbPath);
  _db.pragma("journal_mode = WAL");
  _db.pragma("foreign_keys = ON");
  applySchema(_db);
  return _db;
}

/**
 * For tests. Open a brand-new in-memory db and use it for the lifetime of
 * the test. Call `resetDb()` between tests.
 */
export function setDbForTesting(db: Database.Database): void {
  _db = db;
}

export function resetDb(): void {
  _db?.close();
  _db = null;
}

function applySchema(db: Database.Database): void {
  const schemaPath = join(__dirname, "..", "..", "schema.sql");
  let sql: string;
  try {
    sql = readFileSync(schemaPath, "utf8");
  } catch {
    // Fallback: inline minimal schema if the schema file is not next to dist.
    sql = `
      CREATE TABLE IF NOT EXISTS notes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        body TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE IF NOT EXISTS note_tags (
        note_id INTEGER NOT NULL,
        tag TEXT NOT NULL,
        PRIMARY KEY (note_id, tag),
        FOREIGN KEY (note_id) REFERENCES notes(id) ON DELETE CASCADE
      );
    `;
  }
  db.exec(sql);
}

// --- Note operations -------------------------------------------------------

function rowToNote(db: Database.Database, row: {
  id: number;
  title: string;
  body: string;
  created_at: string;
  updated_at: string;
}): Note {
  const tags = db
    .prepare("SELECT tag FROM note_tags WHERE note_id = ? ORDER BY tag")
    .all(row.id) as Array<{ tag: string }>;
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    tags: tags.map((t) => t.tag),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function createNote(input: {
  title: string;
  body: string;
  tags: string[];
}): Note {
  if (!input.title.trim()) throw new ValidationError("Title cannot be empty.");
  const db = getDb();
  const result = db
    .prepare("INSERT INTO notes (title, body) VALUES (?, ?)")
    .run(input.title.trim(), input.body);
  const id = Number(result.lastInsertRowid);
  insertTags(db, id, input.tags);
  return getNote(id);
}

export function getNote(id: number): Note {
  const db = getDb();
  const row = db.prepare("SELECT * FROM notes WHERE id = ?").get(id) as
    | { id: number; title: string; body: string; created_at: string; updated_at: string }
    | undefined;
  if (!row) throw new NotFoundError(`Note ${id}`);
  return rowToNote(db, row);
}

export function updateNote(
  id: number,
  patch: { title?: string; body?: string; tags?: string[] }
): Note {
  const db = getDb();
  const existing = db.prepare("SELECT id FROM notes WHERE id = ?").get(id);
  if (!existing) throw new NotFoundError(`Note ${id}`);

  const fields: string[] = [];
  const values: unknown[] = [];
  if (patch.title !== undefined) {
    if (!patch.title.trim()) throw new ValidationError("Title cannot be empty.");
    fields.push("title = ?");
    values.push(patch.title.trim());
  }
  if (patch.body !== undefined) {
    fields.push("body = ?");
    values.push(patch.body);
  }
  if (fields.length) {
    fields.push("updated_at = datetime('now')");
    values.push(id);
    db.prepare(`UPDATE notes SET ${fields.join(", ")} WHERE id = ?`).run(...values);
  }
  if (patch.tags !== undefined) {
    db.prepare("DELETE FROM note_tags WHERE note_id = ?").run(id);
    insertTags(db, id, patch.tags);
  }
  return getNote(id);
}

export function deleteNote(id: number): void {
  const db = getDb();
  const result = db.prepare("DELETE FROM notes WHERE id = ?").run(id);
  if (result.changes === 0) throw new NotFoundError(`Note ${id}`);
}

export function searchNotes(opts: {
  query?: string;
  tag?: string;
  limit: number;
  offset: number;
}): ListResult<Note> {
  const db = getDb();
  const where: string[] = [];
  const params: unknown[] = [];

  let baseSql = "SELECT DISTINCT n.* FROM notes n";
  let countSql = "SELECT COUNT(DISTINCT n.id) as total FROM notes n";

  if (opts.tag) {
    baseSql += " INNER JOIN note_tags nt ON nt.note_id = n.id";
    countSql += " INNER JOIN note_tags nt ON nt.note_id = n.id";
    where.push("nt.tag = ?");
    params.push(opts.tag);
  }

  if (opts.query) {
    baseSql += " INNER JOIN notes_fts f ON f.rowid = n.id";
    countSql += " INNER JOIN notes_fts f ON f.rowid = n.id";
    where.push("notes_fts MATCH ?");
    // Use a phrase-style match for the user's query. Single quotes escape the
    // query for FTS5.
    params.push(buildFtsQuery(opts.query));
  }

  const whereClause = where.length ? " WHERE " + where.join(" AND ") : "";
  const totalRow = db
    .prepare(countSql + whereClause)
    .get(...params) as { total: number };

  const order = " ORDER BY n.updated_at DESC LIMIT ? OFFSET ?";
  const rows = db
    .prepare(baseSql + whereClause + order)
    .all(...params, opts.limit, opts.offset) as Array<{
    id: number;
    title: string;
    body: string;
    created_at: string;
    updated_at: string;
  }>;

  const items = rows.map((r) => rowToNote(db, r));
  return {
    items,
    total: totalRow.total,
    has_more: opts.offset + items.length < totalRow.total,
    next_offset:
      opts.offset + items.length < totalRow.total ? opts.offset + items.length : null,
  };
}

export function listTags(): Array<{ tag: string; count: number }> {
  const db = getDb();
  return db
    .prepare("SELECT tag, COUNT(*) as count FROM note_tags GROUP BY tag ORDER BY tag")
    .all() as Array<{ tag: string; count: number }>;
}

function insertTags(db: Database.Database, noteId: number, tags: string[]): void {
  if (!tags.length) return;
  const stmt = db.prepare("INSERT OR IGNORE INTO note_tags (note_id, tag) VALUES (?, ?)");
  const tx = db.transaction((arr: string[]) => {
    for (const tag of arr) {
      const clean = tag.trim().toLowerCase();
      if (clean) stmt.run(noteId, clean);
    }
  });
  tx(tags);
}

/**
 * Build a safe FTS5 query string from user input. Strips special chars and
 * wraps each token. Avoids FTS syntax injection while keeping it useful.
 */
function buildFtsQuery(input: string): string {
  const tokens = input
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.replace(/[^a-z0-9_]/g, ""))
    .filter(Boolean);
  if (!tokens.length) return "\"\"";
  return tokens.map((t) => `"${t}"*`).join(" ");
}
