# notes-mcp-server

The reference implementation. A production-grade MCP server for personal notes. Supports both stdio (for local hosts like Claude Code) and Streamable HTTP (for remote deployment). Bearer-token auth on the HTTP path. SQLite persistence with full-text search.

Use this as the template for your own production MCP servers. Everything you need for a real deployment is in here.

## Features

- Six tools. `notes_search`, `notes_list_tags`, `notes_get`, `notes_create`, `notes_update`, `notes_delete`.
- Two transports. stdio for local hosts, Streamable HTTP for remote.
- Bearer-token auth on HTTP, with a clear dev-mode fallback.
- SQLite with FTS5 for full-text search.
- Pagination on every list operation.
- Zod schemas with strict mode.
- Vitest test suite covering db layer, tool handlers, and auth.
- GitHub Actions CI matrix across Node 18, 20, and 22.
- Dockerfile for production deployment.
- Docs for architecture and deployment.
- 10 evaluation questions for measuring how well a model uses the server.

## Quick start

```bash
npm install
npm run build
npm test
```

Then run as a stdio server.

```bash
node dist/index.js
```

Or as an HTTP server.

```bash
TRANSPORT=http NOTES_BEARER_TOKEN=mysecret npm start
```

Test with the Inspector.

```bash
npx @modelcontextprotocol/inspector node dist/index.js
```

## Add to Claude Code

stdio.

```bash
claude mcp add notes --scope user -- node /absolute/path/to/dist/index.js
```

HTTP (after deploying somewhere).

```bash
claude mcp add notes-remote --transport http \
  --url https://your-host.example.com/mcp \
  --header "Authorization=Bearer your-token"
```

## Environment variables

| Var | Default | Purpose |
|-----|---------|---------|
| `TRANSPORT` | `stdio` | `stdio` or `http`. |
| `NOTES_DB_PATH` | `./notes.db` | Path to SQLite file. |
| `NOTES_BEARER_TOKEN` | unset | Required for HTTP in prod. Unset means dev mode. |
| `PORT` | `3000` | HTTP port. |
| `HTTP_BIND` | `127.0.0.1` | HTTP bind address. |
| `ALLOWED_ORIGINS` | local defaults | Comma-separated CORS allow-list. |

## What to study

Read in this order.

1. `src/index.ts`. Picks transport.
2. `src/server.ts`. Tool registration with annotations and descriptions.
3. `src/schemas/notes.ts`. Single source of truth for input shapes.
4. `src/tools/notes.ts`. Handlers. Pure-ish functions returning the MCP response shape.
5. `src/services/db.ts`. Data layer. No MCP knowledge.
6. `src/services/auth.ts`. Bearer auth with dev-mode fallback.
7. `src/transports/http.ts`. Express setup, origin check, stateless transport per request.
8. `tests/notes.test.ts`. How to test handlers without spinning up the server.

Then read `docs/architecture.md` for the why behind the structure, and `docs/deploy.md` for production patterns.

## Folder map

```
.
├── src/                  Source code
├── tests/                Vitest tests
├── docs/                 Architecture + deploy guides
├── evals/                Eval questions
├── schema.sql            SQLite schema
├── Dockerfile            Production image
├── .github/workflows/    CI
├── package.json
├── tsconfig.json
└── vitest.config.ts
```
