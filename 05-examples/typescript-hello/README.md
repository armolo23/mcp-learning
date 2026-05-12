# typescript-hello

The smallest possible MCP server in TypeScript. One file, three tools.

## Tools

- `hello_greet` (name, formal). Returns a greeting.
- `hello_echo` (message). Returns input unchanged.
- `hello_add` (a, b). Returns the sum.

## Run

```bash
npm install
npm run build
node dist/index.js
```

Or dev mode without building.

```bash
npm run dev
```

Test in the Inspector.

```bash
npm run build
npx @modelcontextprotocol/inspector node dist/index.js
```

## Add to Claude Code

```bash
claude mcp add hello-ts --scope user -- node /absolute/path/to/typescript-hello/dist/index.js
```

## What this demonstrates

- The modern `server.registerTool(...)` API. Not the deprecated `server.tool(...)`.
- Zod schemas with `.strict()` to reject unexpected fields.
- Per-field `.describe()` so the schema the model sees is informative.
- Returning both `content` (text the model reads) and `structuredContent` (typed object the host can use).
- Stderr logging via `console.error`. stdout is reserved for protocol messages.

Compare side by side with `python-hello/` to see how the same idea looks in both stacks.
