# Tool Design

This is the most important page in the build track. The protocol is plumbing. Tool design is where servers earn their keep or fail. Good design makes the model dramatically more reliable.

## The core idea

Your tools are the API the model sees. The model decides whether to call a tool based on its name, description, and parameters. It decides whether the call succeeded based on the returned content. Everything you put in those fields is a prompt.

That reframes the problem. You are not just writing a function. You are writing a function plus its prompt. Both have to be good.

## Naming

A few rules that pay off.

**Service prefix**. `github_create_issue`, `slack_send_message`, `notes_search`. Without prefixes, two servers can collide on `create_issue` or `send_message` and the model gets confused.

**Verb-led**. Start with the action. `list_projects`, `get_user`, `create_invoice`. Not `projects` or `user_get`.

**snake_case**. Conventional across the MCP ecosystem. Both Python and TS tools use snake_case names even though the languages prefer different conventions internally.

**Specific over generic**. `slack_send_message_to_channel` is better than `slack_send`. The model can guess what each one does without reading the description.

## Granularity

A common mistake is one tool per API endpoint. Sometimes that is right. Often it is not.

**Too granular**. Five tools for "list filters", "list folders", "list items in folder", "list items by filter", "list items by user". The model has to figure out which one to use. Easier mistake to make.

**Too coarse**. One `database_query` tool that takes raw SQL. Powerful but you have offloaded all the reasoning to the model. It is also harder to validate, harder to permission, and harder to debug.

**Right level**. Tools that map to coherent user intents. `list_items` with optional filter args. `search_items` for full text. `get_item` for a single record. Each tool is something a person would naturally say in plain English.

If you are unsure, prefer slightly more granular at first. Easier to add a tool than to remove one (removing breaks anything depending on it).

## Descriptions

The description is a prompt to the model. Write it that way.

A good description.

```
Search GitHub issues across a repository by text query, label, state, or assignee.

Args:
  - owner (string): Repo owner (e.g. "anthropics")
  - repo (string): Repo name (e.g. "claude-code")
  - query (string, optional): Full-text query against issue title and body
  - labels (string[], optional): Filter by label names
  - state (string, optional): "open", "closed", or "all". Default "open".

Returns:
  JSON object with { total, items[], has_more, next_offset }.
  Each item has { number, title, author, state, labels, url }.

Use when: the user asks about issues, bug reports, feature requests, or open work.
Do not use: for pull requests (use github_list_pull_requests instead).
```

A bad description.

```
List issues.
```

The bad one tells the model nothing about what fields exist, what to expect back, or when not to use the tool. The model will guess and often guess wrong.

## Input schemas

Three rules.

**Constrain values where you can**. `min`, `max`, `enum`, `pattern`. The model is good at obeying constraints when they are stated.

**Describe every field**. Not "id" but "GitHub issue number, e.g. 142". Examples in the description help the model produce well-formed inputs.

**Optional with defaults rather than required everywhere**. If you make every parameter required, the model has to fill them all out even when sensible defaults exist. Make defaults explicit in the schema.

## Output format

You have two output channels. Use both.

**`content[]`**. What the model reads. Should be human-readable but structured enough that the model can find specific facts. Markdown is great. Plain text with clear sections is fine.

**`structuredContent`**. What the host can render programmatically. The raw object the host would have wanted from a normal API.

A pattern that works well.

```typescript
const items = await api.search(params);
const text = formatAsMarkdown(items);
return {
  content: [{ type: "text", text }],
  structuredContent: { total: items.length, items }
};
```

The text version is filtered and pretty. The structured version is complete. The host can show the pretty one in chat and use the full one to build a UI panel.

## Pagination

For any tool that returns a list, support pagination from day one.

The standard shape.

```typescript
{
  limit: number,        // requested page size
  offset: number,       // skip this many results
}

// Response
{
  total: number,        // total items matching the query
  count: number,        // items in this page
  items: any[],
  has_more: boolean,
  next_offset?: number  // present if has_more
}
```

Default limit should be small (20 to 50). The model is not going to read 1000 items even if you return them. They will just eat context.

Always cap the max limit on the server side. Even if the client asks for 10000, return at most 200 or whatever you decide is reasonable.

## Truncation

If a response could exceed a reasonable size (say 25 KB of text), build in truncation logic. Return the first N items with a clear message.

```
Showing 50 of 350 items. Use offset=50 to see more, or add filters to narrow the search.
```

Always tell the model how to get more. Otherwise it doesn't know that more exists.

## Error messages

A failed tool call should always return a text message the model can reason about. Two patterns.

**Bad error**. `"Error: 500"`. The model has no idea what to do.

**Good error**. `"Error. The repo 'foo/bar' was not found. Check the owner and repo name, or use github_search_repos to find it."`

Bake the next-step hint into the message. The model will often try the suggested recovery automatically.

Don't expose internal stack traces or DB error strings. Those are noise to the model and a security smell.

## Idempotency and safety annotations

Set these on every tool.

| Annotation | When true |
|------------|-----------|
| `readOnlyHint` | Tool never modifies anything. |
| `destructiveHint` | Tool can delete or overwrite. Hosts will ask before running. |
| `idempotentHint` | Same args produce same result, safe to retry. |
| `openWorldHint` | Tool talks to external systems (most do). |

Conservative defaults are safer. If unsure, set `destructiveHint: true` and `readOnlyHint: false`.

## Composing tools

Design your tool set so the model can chain them. A common pattern.

1. `search_X` returns a list with IDs.
2. `get_X` takes an ID and returns the full record.
3. `update_X` takes an ID and changes.

The model finds something via search, picks one, fetches its details, and acts on it. Each step has obvious inputs from the previous step's outputs. If your tool set requires the model to invent IDs out of thin air, the design is wrong.

## A closing note

The 80% rule. A poorly-named tool with a great description is more usable than a perfectly-named tool with a bad description. The description is where you bake in everything the model needs to know. Spend most of your design effort there.

## What to read next

`05-resources-and-prompts.md` for the other two primitives, `06-auth-patterns.md` for credentials.
