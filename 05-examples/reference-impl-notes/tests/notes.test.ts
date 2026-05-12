import { describe, it, expect, beforeEach, afterEach } from "vitest";
import Database from "better-sqlite3";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  setDbForTesting,
  resetDb,
  createNote,
  getNote,
  updateNote,
  deleteNote,
  searchNotes,
  listTags,
} from "../src/services/db.js";
import {
  handleCreate,
  handleGet,
  handleUpdate,
  handleDelete,
  handleSearch,
  handleListTags,
} from "../src/tools/notes.js";

function freshDb(): Database.Database {
  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  const schema = readFileSync(join(__dirname, "..", "schema.sql"), "utf8");
  db.exec(schema);
  return db;
}

beforeEach(() => {
  setDbForTesting(freshDb());
});

afterEach(() => {
  resetDb();
});

describe("db layer", () => {
  it("creates and retrieves a note", () => {
    const note = createNote({ title: "Hello", body: "World", tags: ["greeting", "intro"] });
    expect(note.id).toBeGreaterThan(0);
    expect(note.title).toBe("Hello");
    expect(note.tags).toEqual(["greeting", "intro"]);

    const fetched = getNote(note.id);
    expect(fetched.title).toBe("Hello");
  });

  it("rejects empty titles", () => {
    expect(() => createNote({ title: "  ", body: "x", tags: [] })).toThrow();
  });

  it("updates a note partially", () => {
    const note = createNote({ title: "Original", body: "Body", tags: ["a"] });
    const updated = updateNote(note.id, { title: "Changed" });
    expect(updated.title).toBe("Changed");
    expect(updated.body).toBe("Body");
    expect(updated.tags).toEqual(["a"]);
  });

  it("replaces tags on update when provided", () => {
    const note = createNote({ title: "T", body: "", tags: ["old"] });
    const updated = updateNote(note.id, { tags: ["new", "other"] });
    expect(updated.tags).toEqual(["new", "other"]);
  });

  it("deletes a note and its tags", () => {
    const note = createNote({ title: "Goodbye", body: "", tags: ["x"] });
    deleteNote(note.id);
    expect(() => getNote(note.id)).toThrow();
    expect(listTags()).toEqual([]);
  });

  it("paginates search results", () => {
    for (let i = 0; i < 25; i++) {
      createNote({ title: `Note ${i}`, body: "filler", tags: [] });
    }
    const page1 = searchNotes({ limit: 10, offset: 0 });
    expect(page1.items).toHaveLength(10);
    expect(page1.total).toBe(25);
    expect(page1.has_more).toBe(true);
    expect(page1.next_offset).toBe(10);

    const page3 = searchNotes({ limit: 10, offset: 20 });
    expect(page3.items).toHaveLength(5);
    expect(page3.has_more).toBe(false);
    expect(page3.next_offset).toBeNull();
  });

  it("filters by tag", () => {
    createNote({ title: "A", body: "", tags: ["alpha"] });
    createNote({ title: "B", body: "", tags: ["beta"] });
    createNote({ title: "AB", body: "", tags: ["alpha", "beta"] });
    const result = searchNotes({ tag: "alpha", limit: 10, offset: 0 });
    expect(result.items).toHaveLength(2);
    expect(result.items.every((n) => n.tags.includes("alpha"))).toBe(true);
  });

  it("full-text searches title and body", () => {
    createNote({ title: "Postgres tuning", body: "indexes and explain plans", tags: [] });
    createNote({ title: "Redis basics", body: "key value store", tags: [] });
    const result = searchNotes({ query: "indexes", limit: 10, offset: 0 });
    expect(result.items).toHaveLength(1);
    expect(result.items[0].title).toBe("Postgres tuning");
  });

  it("lists tags with counts", () => {
    createNote({ title: "1", body: "", tags: ["work", "urgent"] });
    createNote({ title: "2", body: "", tags: ["work"] });
    createNote({ title: "3", body: "", tags: ["home"] });
    const tags = listTags();
    expect(tags).toContainEqual({ tag: "home", count: 1 });
    expect(tags).toContainEqual({ tag: "urgent", count: 1 });
    expect(tags).toContainEqual({ tag: "work", count: 2 });
  });
});

describe("tool handlers", () => {
  it("handleCreate returns success with structured content", async () => {
    const res = await handleCreate({ title: "Test", body: "x", tags: ["t1"] });
    expect("isError" in res ? res.isError : false).toBe(false);
    expect(res.structuredContent).toMatchObject({ title: "Test", tags: ["t1"] });
  });

  it("handleCreate returns tool error for invalid input", async () => {
    const res = await handleCreate({ title: "", body: "x", tags: [] });
    expect("isError" in res && res.isError).toBe(true);
  });

  it("handleGet returns not-found error for missing id", async () => {
    const res = await handleGet({ id: 99999 });
    expect("isError" in res && res.isError).toBe(true);
    expect(res.content[0].text).toContain("not found");
  });

  it("handleSearch returns hint when no results", async () => {
    const res = await handleSearch({ query: "nothing-matches", limit: 20, offset: 0, response_format: "markdown" });
    expect("isError" in res ? res.isError : false).toBe(false);
    expect(res.content[0].text).toContain("No notes matched");
  });

  it("handleUpdate updates and returns the new note", async () => {
    const created = await handleCreate({ title: "Old", body: "", tags: [] });
    const id = (created.structuredContent as { id: number }).id;
    const updated = await handleUpdate({ id, title: "New" });
    expect("isError" in updated ? updated.isError : false).toBe(false);
    expect((updated.structuredContent as { title: string }).title).toBe("New");
  });

  it("handleDelete reports success", async () => {
    const created = await handleCreate({ title: "Doomed", body: "", tags: [] });
    const id = (created.structuredContent as { id: number }).id;
    const deleted = await handleDelete({ id });
    expect("isError" in deleted ? deleted.isError : false).toBe(false);
    const after = await handleGet({ id });
    expect("isError" in after && after.isError).toBe(true);
  });

  it("handleListTags returns empty state cleanly", async () => {
    const res = await handleListTags();
    expect("isError" in res ? res.isError : false).toBe(false);
    expect(res.content[0].text).toContain("No tags");
  });
});
