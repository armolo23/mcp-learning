/**
 * Zod input schemas for every notes tool.
 *
 * Constraint values are deliberate.
 *   - Title 1 to 200 chars
 *   - Body up to 50000 chars
 *   - Up to 20 tags per note
 *   - Tag length 1 to 50 chars, alphanumeric and dashes
 *
 * Tightening these later is a breaking change. Loosening is not.
 */

import { z } from "zod";
import { DEFAULT_LIMIT, MAX_LIMIT } from "../constants.js";

const TagSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z0-9-]+$/, "Tags must be alphanumeric and dashes only");

export const CreateNoteSchema = z
  .object({
    title: z
      .string()
      .min(1, "Title cannot be empty")
      .max(200, "Title too long")
      .describe("Note title. 1 to 200 chars. Plain text."),
    body: z
      .string()
      .max(50_000, "Body too long")
      .default("")
      .describe("Note body. Markdown supported. Up to 50000 chars."),
    tags: z
      .array(TagSchema)
      .max(20, "At most 20 tags per note")
      .default([])
      .describe("Tags. Alphanumeric and dashes only. Lowercased on insert."),
  })
  .strict();

export const GetNoteSchema = z
  .object({
    id: z.number().int().positive().describe("Note ID"),
  })
  .strict();

export const UpdateNoteSchema = z
  .object({
    id: z.number().int().positive().describe("Note ID to update"),
    title: z.string().min(1).max(200).optional().describe("New title"),
    body: z.string().max(50_000).optional().describe("New body"),
    tags: z
      .array(TagSchema)
      .max(20)
      .optional()
      .describe("New full tag set. Replaces all existing tags on the note."),
  })
  .strict();

export const DeleteNoteSchema = z
  .object({
    id: z.number().int().positive().describe("Note ID to delete"),
  })
  .strict();

export const SearchNotesSchema = z
  .object({
    query: z
      .string()
      .max(200)
      .optional()
      .describe(
        "Full-text query against title and body. Omit to list all notes (optionally filtered by tag)."
      ),
    tag: z
      .string()
      .min(1)
      .max(50)
      .optional()
      .describe("Filter results to notes that have this tag"),
    limit: z
      .number()
      .int()
      .min(1)
      .max(MAX_LIMIT)
      .default(DEFAULT_LIMIT)
      .describe(`Max results to return. 1 to ${MAX_LIMIT}.`),
    offset: z
      .number()
      .int()
      .min(0)
      .default(0)
      .describe("Number of results to skip for pagination"),
    response_format: z
      .enum(["markdown", "json"])
      .default("markdown")
      .describe("Output format"),
  })
  .strict();

export const ListTagsSchema = z.object({}).strict();

export type CreateNoteInput = z.infer<typeof CreateNoteSchema>;
export type GetNoteInput = z.infer<typeof GetNoteSchema>;
export type UpdateNoteInput = z.infer<typeof UpdateNoteSchema>;
export type DeleteNoteInput = z.infer<typeof DeleteNoteSchema>;
export type SearchNotesInput = z.infer<typeof SearchNotesSchema>;
