# Example Projects

Five runnable MCP server projects, from minimal to production-grade.

## Order to try them

1. **`python-hello/`**. The smallest possible FastMCP server. One file, three tools, stdio only. Goal is to demystify the framework.

2. **`typescript-hello/`**. Same idea in TypeScript with the official SDK. Read both to compare the two stacks side by side.

3. **`python-weather/`**. A FastMCP server that wraps a public weather API. Demonstrates async HTTP, pagination, error handling, real upstream calls.

4. **`typescript-filesystem/`**. A TS server with sandboxed file operations. Demonstrates path validation, multiple coordinated tools, real security concerns.

5. **`reference-impl-notes/`**. A production-grade TS notes server. Both stdio and Streamable HTTP transports, bearer-token auth, SQLite persistence, vitest tests, GitHub Actions CI, Dockerfile, deploy docs. This is the showcase. Everything else builds toward it.

## How to run any of them

Each project has its own README with instructions. The short version.

**Python projects**. Need Python 3.10+ and `uv`. From inside the project folder:

```bash
uv sync
uv run python server.py
```

Test it with:

```bash
npx @modelcontextprotocol/inspector uv run python server.py
```

**TypeScript projects**. Need Node 18+. From inside the project folder:

```bash
npm install
npm run build
node dist/index.js
```

Or in dev mode without building:

```bash
npm run dev
```

Test it with:

```bash
npx @modelcontextprotocol/inspector node dist/index.js
```

## Wiring an example into Claude Code

Once you have a project running, add it to your Claude Code config so you can use it in real conversations.

```bash
claude mcp add notes --scope user -- node /absolute/path/to/reference-impl-notes/dist/index.js
```

Or for Python:

```bash
claude mcp add weather --scope user -- uv --directory /absolute/path/to/python-weather run python server.py
```

Restart Claude Code. The tools show up in the agent's tool list.

## Adapting an example

Copy the folder, rename, change the service name in the server constructor, swap out the tools for your own. The plumbing is the same. The tools are yours.
