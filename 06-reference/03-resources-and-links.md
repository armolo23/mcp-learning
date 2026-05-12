# Resources and Links

Curated external resources. Not exhaustive. The ones I'd actually go back to.

## Official

**Specification**. https://modelcontextprotocol.io/specification/2025-11-25/. The authoritative protocol reference.

**Spec sitemap**. https://modelcontextprotocol.io/sitemap.xml. Index of every spec page. Append `.md` to any URL for markdown.

**Main GitHub org**. https://github.com/modelcontextprotocol. Spec, SDKs, reference servers all here.

**Reference servers**. https://github.com/modelcontextprotocol/servers. Filesystem, git, GitHub, Postgres, SQLite, Slack, etc. Read the source. It's the canonical way to build a server.

**Blog**. https://blog.modelcontextprotocol.io. Roadmap updates, deep dives, working group reports.

## SDKs

**TypeScript SDK**. https://github.com/modelcontextprotocol/typescript-sdk. The README is excellent. Start there.

**Python SDK**. https://github.com/modelcontextprotocol/python-sdk. Includes FastMCP and the CLI.

**Inspector**. https://github.com/modelcontextprotocol/inspector. The debug UI. Read the README to learn all the flags.

## Anthropic-specific

**Claude Code MCP docs**. https://docs.claude.com/en/docs/claude-code/mcp. How to add and manage MCPs in Claude Code.

**Claude Desktop MCP docs**. https://docs.claude.com/en/docs/agents-and-tools/mcp. Config file locations and patterns.

**Claude Agent SDK**. https://docs.claude.com/en/docs/agent-sdk. How to embed MCP-aware agents in your own apps.

## Articles and writeups

**Auth0 on MCP auth**. https://auth0.com/blog/mcp-specs-update-all-about-auth/. The most thorough writeup of OAuth 2.1 for MCP. Read before you build a remote server.

**Cloudflare MCP transport docs**. https://developers.cloudflare.com/agents/model-context-protocol/transport/. Practical notes on running MCP servers on Cloudflare Workers.

**MCP cheat sheet**. https://www.webfuse.com/mcp-cheat-sheet. Compact one-page reference.

## Communities

**Anthropic Discord** (MCP channels). Hands-on questions and announcements. Look for the invite on docs.claude.com.

**GitHub Discussions on `modelcontextprotocol/modelcontextprotocol`**. Where SEP (Standards Enhancement Proposals) get debated.

## Tools to know

**`npx @modelcontextprotocol/inspector`**. The Inspector. Indispensable.

**`uvx`**. From the `uv` Python project. Runs Python MCP servers without manual venvs. https://github.com/astral-sh/uv.

**`fly.io`**. The fastest path to deploying a Streamable HTTP server. https://fly.io.

**`@modelcontextprotocol/server-everything`**. A demo server that exercises every protocol feature. Run it in the Inspector to see what each capability looks like on the wire.

## What I'd read in order if starting fresh

1. The spec overview at modelcontextprotocol.io.
2. The TypeScript SDK README.
3. The source of `@modelcontextprotocol/server-filesystem`.
4. The Auth0 article on auth.
5. The 2026 roadmap blog post.

That gets you 90% of the way. Everything else is detail.
