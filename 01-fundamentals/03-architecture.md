# Architecture

## The picture

```
+----------------------------------+
|             HOST                 |
|  (Claude Desktop, Claude Code,   |
|   Cursor, your custom agent)     |
|                                  |
|   +---------+    +---------+     |
|   | Client  |    | Client  | ... |
|   +----+----+    +----+----+     |
|        |              |          |
+--------|--------------|----------+
         | stdio/HTTP   | stdio/HTTP
         v              v
   +-----+------+ +-----+------+
   |  Server A  | |  Server B  |
   |  (github)  | |  (slack)   |
   +-----+------+ +-----+------+
         |              |
         v              v
   GitHub API     Slack API
```

The host runs the model and the agent loop. For each MCP server it wants to use, it spawns a client. Each client maintains one connection to one server. The server talks to the actual external system on the other side.

## Host responsibilities

The host is the orchestrator. It decides which servers to connect to, when to call tools, and how to present results to the user.

Concretely the host handles.

**Server lifecycle**. Spawning stdio subprocesses, opening HTTP connections, reconnecting when a server crashes.

**Authorization**. Deciding which tools the model is allowed to call, asking the user for permission when needed. The protocol itself does not enforce permissions. The host does.

**Tool routing**. When the model emits a tool call, the host figures out which client owns that tool and forwards the call.

**Context management**. Deciding which tool results to keep in context, which to summarize, which to drop.

**UI**. Rendering tool results, showing progress, surfacing prompts as slash commands.

## Client responsibilities

The client is a thin layer inside the host. One client per server.

It handles the JSON-RPC framing, the capability handshake, request and response correlation, and reconnection on the transport level. Most host developers do not write clients from scratch. The SDKs include client implementations.

## Server responsibilities

The server is where most of your work goes. It exposes a set of tools, resources, and prompts, and translates incoming MCP calls into operations on whatever external system it wraps.

A server handles.

**Capability advertisement**. Telling the client what tools and resources it offers.

**Tool execution**. Validating inputs, calling the underlying API, formatting the response.

**Resource serving**. Listing available URIs, returning their contents on request.

**Auth to the upstream system**. The server holds the API keys, OAuth tokens, or database credentials. The client does not.

**Error handling**. Returning structured errors the client and model can act on.

## The capability handshake

When a client connects to a server, they exchange a handshake.

1. Client sends `initialize` with its protocol version and capabilities (does it support tool list changes, does it support roots, etc).
2. Server responds with its own protocol version and capabilities (does it offer tools, resources, prompts, does it support pagination, etc).
3. Client sends `initialized` notification to confirm.

After that the client can call `tools/list`, `resources/list`, `prompts/list`, and start invoking things.

Capability negotiation matters because the protocol evolves. A new client talking to an old server should still work. The handshake tells each side what features the other supports.

## Why client and server are separate

You might wonder why the host needs both a client component and a server. The answer is decoupling.

The server runs in its own process. If it crashes, the host keeps going. If the server is malicious or buggy, the blast radius is contained to whatever its process can touch. The host can also load servers from third parties without trusting them with full host privileges.

This is also why stdio servers are popular for local tools. They run as a subprocess, so they inherit the user's permissions but get killed when the host exits.

## What to read next

`04-primitives.md` to see what tools, resources, and prompts actually look like on the wire.
