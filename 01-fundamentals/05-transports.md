# Transports

MCP messages travel over a transport. The protocol defines two official transports. There used to be three (stdio, SSE, Streamable HTTP). SSE was deprecated in favor of Streamable HTTP. Anything you build today should use stdio or Streamable HTTP only.

## stdio

The server runs as a subprocess of the host. The host writes JSON-RPC messages to the subprocess's stdin and reads responses from stdout. stderr is for logging.

```
host process
  |
  +-- spawns --> server subprocess
                   stdin  <-- requests
                   stdout --> responses
                   stderr --> logs
```

**When to use**. Local-only servers. The host and the server run on the same machine. Examples include filesystem tools, git wrappers, local SQLite databases, anything that talks to localhost services.

**Pros**. Zero network setup. Inherits the user's permissions. Dies cleanly when the host exits. No auth needed because the host launches it. Lowest possible latency.

**Cons**. Cannot serve multiple clients. Cannot be accessed remotely. Requires the host to know how to launch the subprocess (path, args, env).

**Gotcha**. stdio servers must not write log output to stdout. Stdout is reserved for protocol messages. Use stderr for logs. Mixing them up will break the connection in confusing ways.

## Streamable HTTP

The server runs as an HTTP service at a URL. The host posts JSON-RPC messages to a single endpoint. The server can respond with either a single JSON response or a stream of Server-Sent Events for long-running operations.

```
host  --POST /mcp--> server
                       |
                       v
                  responds with JSON
                  or SSE stream
```

**When to use**. Remote servers, multi-tenant servers, anything that needs to be shared between multiple clients or accessed over a network.

**Pros**. Scales horizontally (stateless mode). Standard HTTP infrastructure (load balancers, auth, observability). Accessible from anywhere. Supports streaming for long ops.

**Cons**. Needs auth (you cannot trust the network). Needs deployment (hosting, TLS, monitoring). Higher latency than stdio.

**Two modes**.

*Stateless*. Every request is independent. No session ID. The server holds no per-client state between calls. Easiest to scale and operate. Pick this by default.

*Stateful*. The server assigns a session ID at initialize, and the client includes it on subsequent requests. Lets the server cache per-session state. Costs you sticky sessions or shared state across replicas. Only use if you actually need it.

## Picking between them

The rule of thumb is simple. If the person using the AI client also controls the machine the server runs on, use stdio. Otherwise use Streamable HTTP.

| Question | stdio | Streamable HTTP |
|----------|-------|-----------------|
| Local-only? | Yes | No |
| Multiple users at once? | No | Yes |
| Needs auth? | No | Yes |
| Easy to deploy? | Trivial | Real work |
| Latency | Minimal | Adds network hop |

You can build a single server that supports both. The example reference implementation in this project does exactly that. Same tool code, different transport wiring at startup based on an env var.

## Security expectations for Streamable HTTP

The spec is strict about HTTP servers.

**Origin header**. The server must validate the `Origin` header on every request to prevent DNS rebinding attacks where a malicious page tricks the browser into making cross-origin MCP calls.

**Bind address**. Local HTTP servers should bind to `127.0.0.1`, not `0.0.0.0`, so they are not exposed to the network.

**Auth tokens**. The server must validate tokens are intended for it, not just accept any valid-looking token. OAuth 2.1 with resource indicators is the recommended pattern. Bearer tokens are acceptable for internal use.

**Session IDs**. If you use stateful mode, session IDs must be cryptographically secure (UUID v4, JWT, hash). Sequential or guessable IDs are an attack vector.

We will cover all of this in detail in `03-building-servers/06-auth-patterns.md`.

## The deprecated SSE transport

You might see references to SSE-only transports in older tutorials. Skip them. SSE was the original remote transport but it had limitations around back-pressure and reconnection. Streamable HTTP supersedes it and can carry SSE streams within itself when needed.

## What to read next

`06-protocol-flow.md` to see the actual JSON-RPC messages on the wire.
