# Architecture

A walkthrough of how the notes server is organized and why.

## Layered structure

```
src/
├── index.ts                # Entry. Picks transport based on env.
├── server.ts               # buildServer() factory. Registers all tools.
├── constants.ts            # Tunables. CHARACTER_LIMIT, ports, etc.
├── transports/
│   ├── stdio.ts            # stdio entry. Subprocess for hosts.
│   └── http.ts             # Streamable HTTP entry. Express app.
├── tools/
│   └── notes.ts            # Tool handlers. Pure functions.
├── schemas/
│   └── notes.ts            # Zod input schemas. Single source of truth.
└── services/
    ├── db.ts               # SQLite layer. Pure data access.
    ├── auth.ts             # Bearer token verification.
    └── errors.ts           # Error types and tool-error helpers.
```

The dependency direction is one-way. `index.ts` depends on `transports/`, `transports/` depends on `server.ts`, `server.ts` depends on `tools/` and `schemas/`, `tools/` depends on `services/` and `schemas/`. No cycles.

## Why this split

**buildServer is a factory, not a singleton.** The HTTP transport builds a fresh server per request. That keeps the server stateless and avoids request-ID collisions. stdio builds it once at startup and reuses it.

**Tool handlers are pure-ish.** They parse input with Zod, call db functions, format output. They don't know about transports. You could unit-test them without any MCP plumbing.

**db.ts is the only place that touches SQLite.** If we replaced SQLite with Postgres, only that file would change. The handlers wouldn't.

**Schemas live separately from handlers.** They are shared between the registration site (server.ts) and the handler (tools/notes.ts). Single definition, two consumers.

## Transport behavior

### stdio

The simpler one. `index.ts` calls `runStdio()`, which calls `buildServer()` once, attaches a `StdioServerTransport`, and the SDK does the rest. Logs go to stderr. The process exits when stdin closes (the host disconnects).

### Streamable HTTP

Each POST to `/mcp` triggers a fresh `buildServer()` and a fresh `StreamableHTTPServerTransport` with `sessionIdGenerator: undefined`. That is stateless mode. The connection lives only as long as the request.

Why stateless. Easier to operate. Any replica can handle any request. No sticky sessions, no shared state. The trade-off is that you can't store anything in memory between requests, but for a notes server backed by SQLite that doesn't matter.

The Express app also exposes a `/health` endpoint outside the auth middleware so load balancers can probe it.

## Auth model

`services/auth.ts` reads `NOTES_BEARER_TOKEN` at module load.

If the env var is set, every HTTP request must include a matching `Authorization: Bearer ...` header. Mismatches return 401.

If the env var is missing, the server runs in dev mode. Requests are accepted without auth, but the bind address is forced to `127.0.0.1` and a warning is printed to stderr.

stdio skips auth entirely. The host launched the subprocess. If the host is compromised, no auth scheme inside the server would help.

To upgrade to OAuth 2.1, replace `verifyBearer` with JWT validation (`jose` or `jsonwebtoken`) and check the `aud` claim matches your server's URL. The rest of the stack does not change.

## Database

SQLite via `better-sqlite3`. Synchronous, fast, zero ops cost. Good fit for a reference impl.

The schema (in `schema.sql`) defines two tables.

```
notes        # id, title, body, timestamps
note_tags    # note_id, tag (compound PK)
```

Plus an FTS5 virtual table for full-text search and three triggers to keep it in sync.

WAL mode is enabled in `getDb()` for better concurrent read performance.

For production at scale you would swap in Postgres or similar. `services/db.ts` is the only file that would change.

## Error model

`services/errors.ts` defines two patterns.

**Custom error classes.** `NotFoundError`, `ValidationError`, `AuthError`. Thrown by db and auth code.

**toolError helper.** Wraps an error message in the MCP tool-error shape `{ isError: true, content: [{ type: "text", text: ... }] }`.

Tool handlers in `tools/notes.ts` catch everything and convert to tool errors. The model sees actionable text and can decide what to retry.

## Constants

`constants.ts` centralizes tunables.

- `CHARACTER_LIMIT` (25000). Truncation threshold for tool responses.
- `DEFAULT_LIMIT` (20). Default page size.
- `MAX_LIMIT` (100). Max page size accepted.
- `HTTP_PORT`, `HTTP_BIND`. Server binding for HTTP transport.
- `ALLOWED_ORIGINS`. Origin header allow-list.

All of these are env-overridable.
