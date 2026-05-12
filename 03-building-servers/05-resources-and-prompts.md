# Resources and Prompts

These are the primitives most server authors skip. They are worth understanding because they unlock UX that tools alone cannot.

## Resources

A resource is read-only data identified by a URI. The host fetches it on demand. The user or host decides what to attach to context. The model does not (usually) pick resources directly.

### When resources beat tools

Three situations where resources are the right choice.

**Static documents the user picks**. A library of templates, design docs, API specs, internal wiki pages. The user wants to attach one to a conversation. Resources are the natural fit.

**Snapshots**. A daily metrics dashboard, a current config, a feature flag list. The host fetches the resource on demand and attaches it.

**Browse-able catalogs**. Recordings, screenshots, log files indexed by date. The user wants to skim and pick.

### When tools beat resources

If the data is searchable or has many parameters, use a tool. Resources have URI templates but they are not for arbitrary querying.

Bad use of resource. `db://customers?name=Acme&active=true&sort=created`. That is a query. Make it a `customers_search` tool.

Good use of resource. `wiki://onboarding/security`. Fixed, browse-able, attachable.

### Implementation in Python

```python
@mcp.resource("file://docs/{name}")
async def get_doc(name: str) -> str:
    """Expose docs from a fixed directory as resources."""
    path = DOCS_ROOT / name
    if not path.is_file() or not path.is_relative_to(DOCS_ROOT):
        raise ValueError(f"Document not found: {name}")
    return path.read_text()
```

URI templates use `{name}` syntax. The framework extracts and validates.

### Implementation in TypeScript

```typescript
server.registerResource(
  {
    uri: "file://docs/{name}",
    name: "Documentation",
    mimeType: "text/markdown",
    description: "Internal documentation indexed by name"
  },
  async (uri) => {
    const match = uri.match(/^file:\/\/docs\/(.+)$/);
    if (!match) throw new Error(`Invalid URI: ${uri}`);
    const name = match[1];
    const content = await readDoc(name);
    return { contents: [{ uri, mimeType: "text/markdown", text: content }] };
  }
);
```

To let clients enumerate available resources, register a list handler too.

```typescript
server.registerResourceList(async () => ({
  resources: (await listDocs()).map((doc) => ({
    uri: `file://docs/${doc.name}`,
    name: doc.title,
    mimeType: "text/markdown"
  }))
}));
```

### Subscriptions

A resource can change. If your server tracks updates, advertise the `subscribe` capability and emit `notifications/resources/updated` when the underlying data changes. Clients that subscribed can re-fetch.

This is overkill for static docs. Useful for dashboards or live data.

## Prompts

A prompt is a reusable conversation template. The server defines it. The host surfaces it as a slash command or menu option. The user triggers it and the server returns a set of messages that get inserted into the conversation.

Prompts are how you ship workflows.

### Examples that make sense

**Code review**. `/review_diff` inserts a prompt that frames the diff and asks for specific kinds of feedback.

**SQL optimization**. `/optimize_query` inserts a prompt that explains the schema and asks the model to suggest indexes.

**Standup**. `/standup` pulls the last day's commits, recent comments, and recent calendar events, then asks the model to draft a status update.

The pattern is the same. The prompt does two things. It sets up context (pulling data via tools or resources), and it gives the model an instruction.

### Implementation in Python

```python
@mcp.prompt(name="review_diff", description="Review a code diff for bugs and style.")
async def review_diff(diff: str) -> list:
    """Generate a code review prompt.

    Args:
        diff (str): The unified diff text.

    Returns:
        A list of messages to insert into the conversation.
    """
    return [
        {
            "role": "user",
            "content": {
                "type": "text",
                "text": (
                    "Review this diff for correctness, performance, and style. "
                    "Flag any security concerns first.\n\n"
                    f"```diff\n{diff}\n```"
                )
            }
        }
    ]
```

### Implementation in TypeScript

```typescript
server.registerPrompt(
  "review_diff",
  {
    description: "Review a code diff for bugs, performance, and style",
    arguments: [
      { name: "diff", description: "The unified diff text", required: true }
    ]
  },
  async ({ diff }) => ({
    messages: [
      {
        role: "user",
        content: {
          type: "text",
          text:
            "Review this diff for correctness, performance, and style. " +
            "Flag any security concerns first.\n\n" +
            "```diff\n" + diff + "\n```"
        }
      }
    ]
  })
);
```

### Where prompts show up

In Claude Code, prompts surface as slash commands. `/review_diff` triggers the prompt.

In Claude Desktop, prompts appear in the slash command menu and the plus-icon menu.

In Cursor, prompts surface under the agent panel.

The key insight. Prompts are how your server ships UX, not just capability. A polished MCP server includes 3 to 5 prompts that cover the most common workflows users have with the underlying system. Plain tool calls force users to compose the workflow themselves.

## When to add resources and prompts

Build tools first. Get them right. Once your tools are stable, ask.

**Should the user be able to attach data from this system to a conversation easily**. If yes, add resources.

**Are there 2 or 3 workflows my users do constantly**. If yes, add prompts for them.

If neither is true, skip these primitives. Not every server needs them.

## What to read next

`06-auth-patterns.md` for credential handling.
