# Glossary

Quick definitions for every MCP-specific term in this curriculum.

**Annotation**. Hint metadata on a tool. `readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`. Tells hosts how the tool behaves so they can decide on permissions.

**Capability**. A feature the client or server advertises during the initialize handshake. Examples include `tools`, `resources`, `prompts`, `sampling`, `roots`.

**Client**. A component inside a host that maintains a 1-to-1 connection with a single MCP server. A host with 5 connected servers runs 5 clients.

**Content block**. A typed unit of data returned by a tool. Types include `text`, `image`, `audio`, `resource`. Tools return arrays of content blocks.

**FastMCP**. The high-level Python framework for building MCP servers. Provided as part of the official Python SDK. Adds decorator-based tool registration and auto-generated schemas.

**FTS5**. SQLite's full-text search extension. Used in the reference impl for searching notes.

**Host**. The application the user interacts with. Claude Desktop, Claude Code, Cursor. Owns the model and the conversation. Spawns clients for each MCP server.

**Initialize**. The first request in any MCP session. Client and server exchange protocol versions and capabilities.

**Inspector**. The official debug UI. `npx @modelcontextprotocol/inspector` opens a web UI that talks directly to any MCP server.

**JSON-RPC**. The wire format MCP uses. Every message is a request, notification, or response in JSON-RPC 2.0 shape.

**MCP**. Model Context Protocol. An open standard for connecting language models to external systems through a uniform interface.

**MCP Inspector**. See Inspector.

**Notification**. A JSON-RPC message that does not expect a response. Used for progress updates, cancellation, and capability changes.

**Origin header**. An HTTP header sent by browsers. MCP HTTP servers must validate it to prevent DNS rebinding attacks.

**Pagination**. Returning results in chunks with `limit` and `offset`. Required for any list-style tool to keep response size manageable.

**Plugin**. A bundle that packages one or more MCP servers along with skills, slash commands, and hooks. Installed as a unit in Claude Code or Cowork.

**Primitive**. The four kinds of capabilities MCP defines. Tools, resources, prompts, and sampling.

**Prompt**. A reusable conversation template the server defines and the host surfaces (usually as a slash command).

**Protocol error**. A JSON-RPC level error in the `error` field of a response. Method not found, invalid params, etc. Distinct from tool errors.

**Resource**. Read-only data identified by a URI that the server exposes. The user or host picks which resources to attach to a conversation, not the model.

**Roots**. A capability where the client tells the server which file paths or URIs it has permission to access. Used by hosts to scope server access.

**Sampling**. A capability where the server asks the host's model to generate content on its behalf. The inverse of tools.

**SDK**. Software Development Kit. The official MCP SDKs are TypeScript (`@modelcontextprotocol/sdk`) and Python (`mcp[cli]`).

**Server**. The process that exposes tools, resources, and prompts to a client. Wraps an underlying system (API, database, filesystem).

**Stateful**. An HTTP transport mode where the server assigns session IDs and the client includes them on subsequent requests. Lets the server keep per-session state.

**Stateless**. An HTTP transport mode where each request is independent. Easier to scale. The default for the reference impl.

**Stdio**. Standard input/output. The local-only MCP transport. Server runs as a subprocess of the host.

**Streamable HTTP**. The modern remote MCP transport. POST requests to a single endpoint, optionally streaming responses via Server-Sent Events.

**Structured content**. The typed object returned alongside text content by modern tools. Hosts use it for UI panels and programmatic access while text content goes to the model.

**Subscribe**. A capability where the client can register to receive notifications when a specific resource changes.

**Tool**. A function the model can call. Has a name, description, input schema, and optionally an output schema and annotations.

**Tool call**. The act of the model invoking a tool. The host receives it, routes it to the right client, gets the result back.

**Tool error**. A failed tool execution returned as a successful JSON-RPC response with `isError: true`. The model can see and reason about it. Distinct from protocol errors.

**Transport**. The underlying channel that carries JSON-RPC messages. stdio or Streamable HTTP.

**URI template**. A pattern with placeholders for resource identifiers. `file://docs/{name}` is a URI template.

**Zod**. A TypeScript schema validation library used for MCP tool input schemas in the TS SDK.
