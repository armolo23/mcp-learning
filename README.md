# MCP Learning Project

A 0-to-1 curriculum for the Model Context Protocol. Theory, hands-on practice, and a production-grade reference implementation. Organized so you can expand it as you go.

Current as of May 2026. Built against MCP spec version `2025-11-25`.

## Folder map

```
.
├── 01-fundamentals/          What MCP is, why it exists, how it works
├── 02-using-mcps/            Consumer side. Wire MCPs into hosts.
├── 03-building-servers/      Producer side. Build your own MCP servers.
├── 04-best-practices/        The deeper principles that separate good from great.
├── 05-examples/              Five runnable example projects.
├── 06-reference/             Glossary, spec notes, external links, changelog.
└── notes/                    Your own scratch space for future additions.
```

Every numbered file inside a folder builds on the previous one. Read in order, or jump to specific topics.

## Suggested learning path

The fastest path from 0 to confident.

**Day 1. The foundation.**

1. `01-fundamentals/01-what-is-mcp.md`. The big picture in 5 minutes.
2. `01-fundamentals/02-why-mcp-exists.md`. The problem statement.
3. `01-fundamentals/03-architecture.md`. Host, client, server roles.
4. `01-fundamentals/04-primitives.md`. Tools, resources, prompts, sampling.
5. `01-fundamentals/05-transports.md`. stdio vs Streamable HTTP.
6. `01-fundamentals/06-protocol-flow.md`. Actual JSON-RPC messages.

After this you understand what MCP is and why each piece exists.

**Day 2. Use it.**

7. `02-using-mcps/01-client-landscape.md`. What's out there.
8. `02-using-mcps/02-claude-code-setup.md` or `03-claude-desktop-setup.md`. Pick your host.
9. Install a real MCP server. Try the official `@modelcontextprotocol/server-filesystem`.
10. `02-using-mcps/05-debugging-with-inspector.md`. Learn the Inspector.

After this you are productive as a user of other people's MCP servers.

**Day 3 and 4. Build it.**

11. `03-building-servers/01-environment-setup.md`. Get the toolchain right.
12. `03-building-servers/02-python-quickstart.md` or `03-typescript-quickstart.md`. Pick a stack.
13. `05-examples/python-hello/` or `05-examples/typescript-hello/`. Run the minimum example.
14. `05-examples/python-weather/` or `05-examples/typescript-filesystem/`. Run a realistic example.
15. `03-building-servers/04-tool-design.md`. The most important page in the build track.

After this you can build small MCP servers.

**Day 5 plus. Go deep.**

16. `04-best-practices/01` through `06`. The principles.
17. `05-examples/reference-impl-notes/`. Production-grade reference. Both transports, auth, tests, CI, Docker. This is the template for your real work.
18. `03-building-servers/06-auth-patterns.md` and `09-deployment.md`. For when you ship.

## What is in each folder

### 01-fundamentals/

Six files. The conceptual model. After reading these you understand the protocol without yet having touched any code.

### 02-using-mcps/

Six files. How to consume MCP servers from various hosts. Configs, install patterns, the Inspector for debugging, security considerations for users.

### 03-building-servers/

Nine files. From environment setup through tool design, auth, error handling, testing, and deployment. Both Python and TypeScript covered.

### 04-best-practices/

Six files. Tool design principles, naming, context management, security, performance, evaluations. The principles that separate functioning servers from servers that models love.

### 05-examples/

Five runnable projects.

- `python-hello/`. Minimal FastMCP. One file, three tools.
- `python-weather/`. FastMCP wrapping a public weather API. Async HTTP, error handling.
- `typescript-hello/`. Minimal MCP SDK. Mirrors python-hello in TS.
- `typescript-filesystem/`. Sandboxed file operations. Path validation, multiple tools.
- `reference-impl-notes/`. Production-grade TypeScript notes server. Both transports, bearer auth, SQLite + FTS5, vitest tests, GitHub Actions CI, Dockerfile, deploy docs, evals.

### 06-reference/

Four files. Glossary, spec notes, curated external links, 2024 to 2026 changelog.

### notes/

Your scratch space. Add your own notes, experiments, half-finished ideas. The folder is intentionally empty so future additions don't clash with anything.

## How to extend this

The structure is meant to grow. A few patterns.

**Add a new fundamental concept**. Drop a new file in `01-fundamentals/` numbered to fit the order. Future readers will go through them sequentially.

**Add a new host**. Add to `02-using-mcps/` if it's a major host. Or create `02-using-mcps/hosts/{name}.md` to keep the top level clean.

**Add a new example project**. Create a folder under `05-examples/`. Add it to `05-examples/README.md` and to this top-level README.

**Add a deep dive on a topic**. Use `04-best-practices/` for principles, or create `07-deep-dives/` if you outgrow that folder.

**Track personal progress**. Use `notes/` for diary-style entries. Or create `notes/projects/` for things you build, `notes/questions/` for things you want to investigate later.

## Conventions used in this project

**Numbered files inside folders**. Read in order. Number them with leading zeros (`01-`, `02-`) so file system order matches logical order.

**Each file ends with "What to read next"**. So you can navigate without coming back to the index.

**Code examples are real**. They build, they run, they have tests. No pseudocode in the examples folder.

**Server names follow MCP conventions**. Python `{service}_mcp`, TypeScript `{service}-mcp-server`. Tool names `snake_case` with a service prefix.

## What this curriculum does not cover

**The Claude Agent SDK in depth**. The MCP curriculum stops at "build a server" and "use a server in a host". Building a custom host with the Agent SDK is its own topic.

**Specific vendor APIs**. The examples wrap simple things (a public weather API, a local filesystem, a SQLite database) so the focus stays on MCP itself. Wrapping GitHub, Slack, Notion, etc. is a straightforward extension.

**The MCP TypeScript schema in line-by-line detail**. The spec repo is the authoritative source for that. We point at it but don't reproduce it.

**Working group discussions and draft features**. Stick to the stable spec. Watch the roadmap for what's coming.

## Where to start right now

If you've read this far. Open `01-fundamentals/01-what-is-mcp.md`.
