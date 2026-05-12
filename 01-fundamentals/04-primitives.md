# Primitives

MCP has four primitives. Three are server-side (tools, resources, prompts) and one is client-side (sampling). You will use tools constantly, resources occasionally, prompts sometimes, and sampling rarely.

## Tools

A tool is a function the model can call. It has a name, a description, an input schema, and an output schema. When the model decides it wants to use a tool, the host sends a `tools/call` request to the server with the tool name and arguments. The server runs the function and returns content.

A tool definition looks like this (TypeScript SDK pattern).

```typescript
server.registerTool(
  "github_create_issue",
  {
    title: "Create GitHub Issue",
    description: "Create a new issue in a GitHub repository.",
    inputSchema: {
      owner: z.string().describe("Repo owner, e.g. 'anthropics'"),
      repo: z.string().describe("Repo name, e.g. 'claude-code'"),
      title: z.string().min(1).max(256),
      body: z.string().optional()
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true
    }
  },
  async (params) => { /* implementation */ }
);
```

The annotations are hints. They tell the host how the tool behaves so the host can decide whether to auto-approve, ask the user first, or block.

`readOnlyHint`. True if the tool only reads, never writes. Safe to auto-run.

`destructiveHint`. True if the tool can delete or overwrite. Host should confirm.

`idempotentHint`. True if calling it twice with the same args is the same as calling it once. Useful for retry logic.

`openWorldHint`. True if the tool talks to external systems (the internet, third-party APIs). False for purely local operations.

Tools return `content`, which is an array of content blocks (text, images, audio, embedded resources). They can also return `structuredContent`, which is a typed object the host can use programmatically. Returning both is the modern pattern. Text content for the model to read, structured content for the host to render in UI.

## Resources

A resource is read-only data identified by a URI. The server exposes a set of resources, the client lists them, and the host attaches selected ones to the conversation.

```typescript
server.registerResource(
  { uri: "file://docs/{name}", name: "Document", mimeType: "text/markdown" },
  async (uri) => {
    const name = uri.match(/^file:\/\/docs\/(.+)$/)?.[1];
    return { contents: [{ uri, mimeType: "text/markdown", text: await load(name) }] };
  }
);
```

Resources are good for static or semi-static data. A document, a config file, a snapshot of a dashboard. The key distinction from tools is who decides to use them. The user or host picks resources. The model picks tools.

If the data is dynamic enough that you want the model to query it (search, filter, paginate), it should be a tool, not a resource. If it is a fixed list of named things the user can pick from, it should be a resource.

## Prompts

A prompt is a reusable conversation template. The server defines it, the host surfaces it (usually as a slash command), and when the user picks it, the server returns a set of messages that get inserted into the conversation.

```typescript
server.registerPrompt(
  "code_review",
  {
    description: "Review a code diff for bugs and style.",
    arguments: [{ name: "diff", description: "The unified diff text", required: true }]
  },
  async ({ diff }) => ({
    messages: [
      { role: "user", content: { type: "text", text: `Review this diff:\n${diff}` } }
    ]
  })
);
```

Prompts are how MCP servers ship workflows. A SQL server might ship a `optimize_query` prompt. A docs server might ship a `summarize_for_executives` prompt. They are not just text snippets. They can include resource references, multiple messages, even few-shot examples.

In Claude Code, prompts surface as slash commands.

## Sampling (client-side)

Sampling is the inverse of tools. The server asks the host's model to generate something on its behalf. This lets servers do AI work without bundling their own model.

Example. A server that processes documents might want to summarize a long file. Instead of calling OpenAI or running its own model, it asks the host (which already has a model loaded) to do the summarization. The host can accept, reject, or modify the request.

Sampling is powerful but adds complexity. The host has to gate it carefully because the server can drive costs and reasoning loops. Most early MCP servers do not use it. The 2026 roadmap is investing in better sampling ergonomics, so expect this to grow.

## Picking the right primitive

A simple decision rule.

If the model needs to perform an action or run a query, use a **tool**.

If the user or host needs to attach static-ish data to context, use a **resource**.

If you want to ship a reusable conversation pattern, use a **prompt**.

If your server needs the host's model to do AI work, use **sampling**.

When in doubt, start with tools. They cover 80% of cases and are the easiest to design and test.

## What to read next

`05-transports.md` to see how these primitives travel between client and server.
