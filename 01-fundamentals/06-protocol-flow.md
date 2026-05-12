# Protocol Flow

This page shows the actual JSON-RPC messages that travel between client and server. You do not write these by hand in normal use (the SDK does), but seeing them once makes the rest of the protocol click.

## JSON-RPC 2.0 in 30 seconds

Every message has these fields.

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": { ... }
}
```

`jsonrpc` is always `"2.0"`. `id` correlates request and response (omitted for notifications). `method` names the operation. `params` carries arguments.

Responses look like this.

```json
{ "jsonrpc": "2.0", "id": 1, "result": { ... } }
```

or for errors

```json
{ "jsonrpc": "2.0", "id": 1, "error": { "code": -32601, "message": "Method not found" } }
```

Notifications omit `id` and never get a response.

## The full session

A complete MCP session has four phases. Initialize, discover, use, shut down.

### Phase 1. Initialize

Client sends.

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "initialize",
  "params": {
    "protocolVersion": "2025-11-25",
    "capabilities": {
      "roots": { "listChanged": true },
      "sampling": {}
    },
    "clientInfo": { "name": "claude-code", "version": "0.4.0" }
  }
}
```

Server responds.

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "protocolVersion": "2025-11-25",
    "capabilities": {
      "tools": { "listChanged": true },
      "resources": { "subscribe": true, "listChanged": true },
      "prompts": { "listChanged": true }
    },
    "serverInfo": { "name": "github-mcp-server", "version": "1.2.0" }
  }
}
```

Client confirms with a notification (no id, no response).

```json
{ "jsonrpc": "2.0", "method": "notifications/initialized" }
```

Now the connection is live.

### Phase 2. Discover

Client asks what tools exist.

```json
{ "jsonrpc": "2.0", "id": 2, "method": "tools/list" }
```

Server replies with a list.

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "result": {
    "tools": [
      {
        "name": "github_create_issue",
        "description": "Create a new issue in a repo.",
        "inputSchema": {
          "type": "object",
          "properties": {
            "owner": { "type": "string" },
            "repo": { "type": "string" },
            "title": { "type": "string" }
          },
          "required": ["owner", "repo", "title"]
        },
        "annotations": { "readOnlyHint": false, "destructiveHint": false }
      }
    ]
  }
}
```

The same pattern applies for `resources/list` and `prompts/list`.

### Phase 3. Use

When the model decides to call a tool, the host sends.

```json
{
  "jsonrpc": "2.0",
  "id": 3,
  "method": "tools/call",
  "params": {
    "name": "github_create_issue",
    "arguments": {
      "owner": "anthropics",
      "repo": "claude-code",
      "title": "Bug in CLI"
    }
  }
}
```

Server runs the function and returns content.

```json
{
  "jsonrpc": "2.0",
  "id": 3,
  "result": {
    "content": [
      { "type": "text", "text": "Created issue #142 in anthropics/claude-code." }
    ],
    "structuredContent": {
      "issue_number": 142,
      "url": "https://github.com/anthropics/claude-code/issues/142"
    }
  }
}
```

The text content goes to the model. The structured content goes to the host UI.

### Phase 4. Shut down

The host sends a notification to indicate the session is closing, then drops the transport. stdio servers just exit when their stdin closes. HTTP servers handle disconnects per-request.

## Notifications you should know

**`notifications/tools/list_changed`**. Server signals that its tool list changed (a new tool became available, an old one was removed). Clients should re-fetch.

**`notifications/resources/updated`**. A specific resource's content changed. Clients that subscribed to it should re-read.

**`notifications/progress`**. Long-running tool calls can stream progress back to the client.

**`notifications/cancelled`**. Either side can cancel an in-flight request.

## Error semantics

There are two layers of error.

**Protocol errors** use JSON-RPC error codes. Method not found, invalid params, parse error. These travel in the `error` field of the response.

**Tool errors** are different. They travel inside a successful `result` with `isError: true`.

```json
{
  "jsonrpc": "2.0",
  "id": 4,
  "result": {
    "isError": true,
    "content": [
      { "type": "text", "text": "Error. Repo 'foo/bar' not found. Check the owner and repo name." }
    ]
  }
}
```

Why two layers. Tool errors are part of the model's reasoning. The model should see the error message and try to recover, the same way it would react to a 404 in any other context. Protocol errors mean something is wrong at the connection level, which the model usually cannot fix.

The implication for server authors. If your tool call fails because the upstream API returned an error, return `isError: true` with a helpful text message. Do not throw a JSON-RPC error. Save those for malformed requests, unsupported methods, and the like.

## What this means for you

You will not write any of this JSON by hand. The SDKs handle framing, ID correlation, and capability negotiation. But understanding the flow is essential for debugging. When something goes wrong, you will read these messages in the MCP Inspector and you need to know what each phase is doing.

## What to read next

You have finished the fundamentals. Move on to `02-using-mcps/` to start consuming MCP servers, or jump to `03-building-servers/` to start writing them.
