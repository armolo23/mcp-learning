# Context Management

Every tool result lives in the model's context window. Big results eat context fast. Once the window fills, the model loses earlier context (the user's question, prior reasoning) and quality degrades. Good servers protect context aggressively.

## The cost of bloat

Concrete example. A `list_files` tool that returns 500 files in a directory at 100 bytes each is 50 KB of text. That's 12,000 tokens. Now the model has 12,000 tokens less to think with.

Same query with a sensible default of 20 files and `has_more: true` returns 2 KB. 480 tokens. The model can decide to paginate if it needs more.

Default to small. Make the model ask for more explicitly.

## Three levers

Three ways to reduce context cost.

### 1. Pagination

Always paginate list operations. Default to 20 to 50 items. Allow up to 100 or 200 max. Reject larger requests with a clear error.

```typescript
const ListSchema = z.object({
  limit: z.number().int().min(1).max(100).default(20),
  offset: z.number().int().min(0).default(0)
});
```

Return pagination metadata. `has_more` and `next_offset` are not optional. The model needs them to know whether to fetch more.

### 2. Field selection

Big records are full of metadata the model doesn't need. Let the caller pick fields.

```typescript
const GetUserSchema = z.object({
  user_id: z.string(),
  fields: z.array(z.enum(["name", "email", "team", "avatar", "preferences"]))
    .default(["name", "email", "team"])
    .describe("Which fields to include. Default minimal set.")
});
```

The default returns the essential fields. The model can ask for more when it needs them.

### 3. Truncation with continuation

For responses that can't be paginated (a single huge document, a long log file), build in truncation.

```typescript
const MAX_CHARS = 25000;

if (text.length > MAX_CHARS) {
  const truncated = text.slice(0, MAX_CHARS);
  return {
    content: [{
      type: "text",
      text: truncated + `\n\n[Truncated. Showing first ${MAX_CHARS} of ${text.length} chars. ` +
            `Call again with offset=${MAX_CHARS} to continue.]`
    }]
  };
}
```

Two things. Tell the model how much was cut. Tell it how to get more.

## Pre-aggregating data

A more advanced lever. Instead of returning raw data, return summaries.

A `search_logs` tool could return all matching log lines. Or it could return a summary.

```
{
  "total_matches": 1247,
  "first_occurrence": "2026-05-12T08:31:00Z",
  "last_occurrence": "2026-05-12T14:55:00Z",
  "by_severity": { "error": 89, "warning": 312, "info": 846 },
  "sample": [/* first 5 matching lines */]
}
```

The model gets enough information to decide what to do next without ingesting 1247 log lines.

The pattern. Read tools have two modes. One returns full data (for when the model needs to display it or process it). One returns summary stats (for when the model is exploring).

```typescript
mode: z.enum(["summary", "full"]).default("summary")
```

## Avoiding redundancy across calls

If the model calls `get_user(42)` three times in a session, the host should ideally cache. Most don't. So your tool can help by returning compact responses that don't repeat the same metadata.

A subtle pattern. Don't include the timestamp of the API call in your response. Don't include the version of the upstream API. Don't include rate limit headers. None of that helps the model. It just costs context.

## Format choice

Markdown is denser than JSON for human reading. JSON is denser than markdown for machine processing. Return both, and let the host decide what to show the model on a per-call basis.

Some hosts (Claude Code) show structured content directly in the UI panel and only put text content in the model's context. In that case, the text content can be a 200-token summary even when the structured content is the full data.

## Counter-pattern. Storing data outside context

For very large data sets, return a reference instead of inline data.

```typescript
return {
  content: [{ type: "text", text: "Stored 1,247 log lines at file://logs/run-abc123. Use file_read or grep_logs to query." }],
  structuredContent: { file_uri: "file://logs/run-abc123", total: 1247 }
};
```

The model can then query the file with other tools. The full data never enters the model's context. The host's UI can still show the count and a sample.

This is how the agent loop scales to large datasets. Pull just the question-relevant slice, not the whole haystack.

## What to read next

`04-security.md`, `05-performance.md`, `06-evaluations.md`.
