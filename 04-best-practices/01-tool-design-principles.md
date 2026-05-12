# Tool Design Principles

The deeper view of `03-building-servers/04-tool-design.md`. Five principles that separate good tool sets from forgettable ones.

## 1. Design for the model, not for the API

A common failure mode is mirroring the upstream API one-to-one. `users.list`, `users.get`, `users.create`, `users.update`, `users.delete`. Five tools, all generic.

Better. Think about what the user actually wants the model to do. `find_user_by_email`, `get_user_profile`, `update_user_email`, `deactivate_user`. Named after intent, not endpoints. The model picks faster and gets the call shape right more often.

The corollary. Sometimes one user intent maps to multiple upstream calls. Wrap them. A `start_onboarding(user_id)` tool that internally calls create_user, send_welcome_email, and create_initial_workspace is far more useful than three separate tools the model has to chain correctly.

## 2. Minimum cognitive load per tool

Each tool should be doable to use without reading the description. The name, the schema with descriptions per field, and the type constraints should make the call shape obvious.

If a tool has 12 parameters, redesign. Either split it into multiple narrower tools, or wrap most params in a single object with sensible defaults so the model only fills in what matters.

A test. If you took the tool list out of context and gave it to a developer, could they invoke each tool correctly without docs. If yes, the model can too.

## 3. Predictable shapes

Consistency across tools makes the entire surface easier to use. Some opinionated defaults.

**Pagination shape**. Always `{ limit, offset, items, total, has_more, next_offset }`. The model learns it once and reuses it.

**Error shape**. Always a text content starting with `"Error. "` followed by what happened and what to try. The model recognizes the prefix and changes its plan accordingly.

**IDs and names**. Show both. `"John Doe (user_12345)"`. The model can refer to the person naturally and use the ID when calling another tool.

**Timestamps**. Always ISO 8601 with timezone. Never epoch seconds. The model reads dates better.

## 4. One result, many views

Return both human-readable and machine-readable representations of the result.

```typescript
return {
  content: [{ type: "text", text: markdown_version }],
  structuredContent: typed_object
};
```

The markdown version helps the model reason about the result. The structured version helps the host build a UI panel or persist the data. Both come from the same source.

A pattern. Build the structured object first, then render it to markdown. Single source of truth, two views.

## 5. Bias toward read-only first

A new MCP server should start with read tools. Search, list, get, filter. These are safe. The model can explore the system without anyone worrying.

Write tools come second. They need careful naming, destructive hints, and ideally idempotency. A `create_X` tool that the model accidentally calls twice should create one X, not two.

Mutation tools should have safety nets baked in. A confirmation step (the model first calls `prepare_delete` which returns a token, then `execute_delete` which requires the token). Default-on dry-run modes. Audit logs.

## Anti-patterns to avoid

**The grab-bag tool**. `do_thing(action, params)` where `action` is "list", "get", "create", etc. Internally easy, externally awful. Split into separate tools.

**Hidden side effects**. A `get_user` tool that also logs the access to an audit trail is fine. A `get_user` tool that triggers a notification to the user is not. Read tools should be read.

**Silent truncation**. Returning the first 10 of 500 results without saying so. The model will think 10 is the total and reason incorrectly.

**Free-form text outputs**. `"Done"` or `"Successfully created"` with no structured data. The model cannot reference the new thing it just created.

**Mirroring REST verbs literally**. `delete_user` is fine, but `patch_user_partial_update_v2` is not.

## Naming conventions cheat sheet

A pattern I steal a lot. Verb + entity + (optional qualifier).

```
list_X            - paginated browse
search_X          - text query
get_X             - single by ID
find_X_by_Y       - single by alternate key
create_X
update_X
delete_X
archive_X         - soft delete
move_X_to_Y       - relocate
copy_X
duplicate_X
```

Stick to a vocabulary. The model picks it up and predicts the names of tools it has not even seen yet.

## What to read next

`02-naming-and-discoverability.md`, `03-context-management.md`.
