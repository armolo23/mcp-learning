# What is MCP

MCP stands for Model Context Protocol. It is an open standard that lets a language model talk to external systems through a uniform interface. The model does not need to know how a database, an API, or a filesystem works internally. It just speaks MCP, and the MCP server on the other side translates that into whatever the underlying system requires.

Think of MCP as USB for AI tools. Before USB, every peripheral had its own connector and driver model. After USB, any device that speaks the standard works with any host. MCP plays the same role for AI. Any client that speaks MCP (Claude, Cursor, your own agent) can use any server that speaks MCP (a GitHub wrapper, a Postgres reader, a custom internal tool).

## The three roles

MCP defines three roles. Understanding them is the foundation for everything else.

**Host**. The application the user interacts with. Claude Desktop, Claude Code, Cursor, your own agent app. The host owns the model and the conversation.

**Client**. A component inside the host that maintains a 1-to-1 connection with a single MCP server. If a host connects to 5 MCP servers, it spawns 5 clients internally.

**Server**. The process that exposes capabilities (tools, resources, prompts) to the client. A server typically wraps one external system, like Slack or a database.

A host can run many clients at once. Each client speaks to exactly one server. Servers are stateless from the host's perspective in the sense that the host treats them as interchangeable plugins.

## What flows between them

MCP is built on JSON-RPC 2.0. Every message is either a request (expects a response), a notification (fire and forget), or a response. The transport layer (stdio or Streamable HTTP) is just the pipe that carries those JSON-RPC messages.

The server advertises three kinds of capabilities.

**Tools**. Functions the model can call. `github_create_issue`, `slack_send_message`, `notes_search`. The model decides when to invoke them.

**Resources**. Read-only data the model can pull, addressed by URI. `file://README.md`, `db://customers/42`. The host (not the model) usually decides what to attach.

**Prompts**. Reusable templates the user can trigger, often surfaced as slash commands or menu items in the host UI.

We will go deeper on each of these in `04-primitives.md`.

## Why standardize

Without MCP, every integration is bespoke. If you want Claude to use 10 internal tools, you write 10 custom integrations into Claude. If you want Cursor to use the same 10 tools, you write 10 more for Cursor. With MCP, you write 10 servers once, and any MCP-compatible host gets them all.

That is the whole point. Write the integration once, plug it in everywhere.

## What MCP is not

MCP is not a model. It does not generate text or make decisions. It just carries messages.

MCP is not a remote-procedure framework for general microservice communication. Use gRPC or REST for that. MCP is shaped around the patterns AI agents need (tool discovery, structured tool calls, resource browsing, streaming progress).

MCP is not a sandbox. A server can do anything its process is allowed to do. Security comes from how the server is built and how the host authorizes calls, not from the protocol itself.

## What to read next

Move to `02-why-mcp-exists.md` for the problem statement, then `03-architecture.md` to see the pieces in detail.
