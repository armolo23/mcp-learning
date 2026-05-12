# Spec Notes

Condensed notes on the MCP specification, current as of May 2026. The current stable spec is dated 2025-11-25.

## Sources of truth

**The specification**. https://modelcontextprotocol.io/specification/2025-11-25/. The authoritative reference. Date-string versioned. New versions release periodically.

**The schema**. https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/schema/2025-11-25/schema.ts. The protocol is defined in TypeScript. Every JSON-RPC message has a typed shape there.

**The sitemap**. https://modelcontextprotocol.io/sitemap.xml. Find all pages. Append `.md` to any URL to get the markdown version (good for grepping or feeding to a model).

## Versioning

The protocol uses date strings as versions. `2024-11-05`, `2025-03-26`, `2025-06-18`, `2025-11-25`. Newer versions add capabilities. Older versions continue to work.

Capability negotiation in the initialize handshake handles compatibility. A new client talking to an old server falls back to the features both support.

## Core message types

Every message is JSON-RPC 2.0.

**Request**. Has `id`, `method`, optional `params`. Expects a response.

**Notification**. Has `method`, optional `params`. No `id`. No response.

**Response**. Has `id` matching the request, plus either `result` or `error`.

Standard methods used in this curriculum.

| Method | Direction | Purpose |
|--------|-----------|---------|
| `initialize` | client to server | Open the session |
| `tools/list` | client to server | List available tools |
| `tools/call` | client to server | Invoke a tool |
| `resources/list` | client to server | List available resources |
| `resources/read` | client to server | Read a resource |
| `prompts/list` | client to server | List available prompts |
| `prompts/get` | client to server | Instantiate a prompt |
| `sampling/createMessage` | server to client | Ask the host's model to generate |
| `notifications/initialized` | client to server | Confirm handshake complete |
| `notifications/tools/list_changed` | server to client | Tool list changed |
| `notifications/resources/updated` | server to client | A resource's content changed |
| `notifications/progress` | server to client | Progress update for a long op |
| `notifications/cancelled` | both ways | Cancel a request |

## Capabilities

Advertised during initialize. Both sides declare what they support.

**Server capabilities**.

| Capability | Meaning |
|------------|---------|
| `tools` | Server exposes tools. `listChanged` if it can notify on changes. |
| `resources` | Server exposes resources. `subscribe` if clients can subscribe to changes. `listChanged` if list changes. |
| `prompts` | Server exposes prompts. `listChanged` if list changes. |
| `logging` | Server can emit log notifications. |

**Client capabilities**.

| Capability | Meaning |
|------------|---------|
| `roots` | Client can declare file roots. `listChanged` if the roots can change. |
| `sampling` | Client can fulfill sampling requests from the server. |

## Tool definitions

A tool definition includes.

```typescript
{
  name: string;
  title?: string;
  description?: string;
  inputSchema: JsonSchema;        // The model uses this to construct calls
  outputSchema?: JsonSchema;      // Optional. Helps clients parse results.
  annotations?: {
    readOnlyHint?: boolean;
    destructiveHint?: boolean;
    idempotentHint?: boolean;
    openWorldHint?: boolean;
  }
}
```

`inputSchema` is JSON Schema, but in practice the SDKs accept Zod (TS) or Pydantic (Python) and convert.

## Tool call results

```typescript
{
  content: Array<TextContent | ImageContent | AudioContent | ResourceLink>;
  structuredContent?: object;
  isError?: boolean;
}
```

`content` is what the model sees. `structuredContent` is what the host can use programmatically. `isError: true` is a tool error.

## Transport requirements

**stdio**.

- Server runs as subprocess.
- Messages on stdin/stdout, one per line (JSON-RPC).
- stderr for logs. Never write logs to stdout.
- Process exits when stdin closes.

**Streamable HTTP**.

- Single endpoint, typically `/mcp`.
- Client POSTs JSON-RPC messages.
- Server responds with JSON or SSE stream.
- Must validate `Origin` header.
- Should support stateless mode (no session ID).

## Roadmap themes for 2026

From the official blog. These are works in progress, not stable spec.

**Enterprise readiness**. Audit logs, SSO-integrated auth, gateway support, config portability. The goal is making MCP deployable inside large orgs with the same controls applied to any service.

**Async operations**. First-class support for tools that take minutes or hours. Today everything is sync. The async extension lets a tool return a job handle and the model polls or subscribes.

**Extensions framework**. Industry-specific protocol extensions (healthcare, finance, education). Formal namespaces so specialized primitives can ship without forking the spec.

**MCP Apps (formerly mcp-ui)**. An extension that lets servers ship interactive UI components, formalized under SEP-1865 in early 2026.

## Practical takeaways

**Pin to a version in production**. Stable, but capability negotiation handles version skew well in practice.

**Don't depend on draft features**. Anything not in the dated spec can change. Implement against the stable spec until features land officially.

**Test against the schema**. The TypeScript schema in the spec repo is the ground truth. The SDKs follow it, but if you implement your own client or server, build against the schema.
