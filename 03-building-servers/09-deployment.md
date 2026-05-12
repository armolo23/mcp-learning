# Deployment

How you deploy an MCP server depends on its transport.

## stdio servers

stdio servers don't get deployed. They get installed.

You publish them to a package registry (npm, PyPI), users add an entry to their host config, and the host runs them as a subprocess.

### Publishing to npm

```json
// package.json
{
  "name": "@yourorg/notes-mcp-server",
  "version": "1.0.0",
  "type": "module",
  "main": "dist/index.js",
  "bin": { "notes-mcp-server": "dist/index.js" },
  "files": ["dist"],
  "scripts": {
    "build": "tsc",
    "prepublishOnly": "npm run build"
  }
}
```

The `bin` field is important. It makes your server executable as a CLI. Users invoke `npx @yourorg/notes-mcp-server` and your `dist/index.js` runs.

Add a shebang to `src/index.ts` so the built file is executable.

```typescript
#!/usr/bin/env node
```

Publish.

```bash
npm publish --access public
```

### Publishing to PyPI

Python servers publish to PyPI using `uv` or `hatch`. The cleanest pattern uses `uvx` for installation.

```toml
# pyproject.toml
[project]
name = "notes-mcp"
version = "1.0.0"
dependencies = ["mcp>=1.0.0", "pydantic>=2", "httpx>=0.27"]

[project.scripts]
notes-mcp = "notes_mcp.server:main"

[build-system]
requires = ["hatchling"]
build-backend = "hatchling.build"
```

Users install with.

```bash
uvx notes-mcp
```

Or in their host config.

```json
{
  "mcpServers": {
    "notes": { "command": "uvx", "args": ["notes-mcp"] }
  }
}
```

## Streamable HTTP servers

HTTP servers are real deployments. Same operational concerns as any web service.

### Single-instance deployment

For low traffic, a single VPS works.

```dockerfile
# Dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY dist ./dist
EXPOSE 3000
ENV NODE_ENV=production
CMD ["node", "dist/index.js"]
```

Deploy on Fly.io, Render, Railway, or any container host.

```bash
fly launch --copy-config --yes
fly secrets set BEARER_TOKEN=xxx UPSTREAM_API_KEY=yyy
fly deploy
```

### Horizontal scaling

For higher traffic, scale horizontally. The key decision is statefulness.

**Stateless mode** (recommended). Every request is independent. Any replica can serve any request. Standard load balancer with round-robin works. The reference implementation in `05-examples/reference-impl-notes/` is stateless.

**Stateful mode**. The server holds per-session state in memory. Either pin clients to the same replica (sticky sessions) or move the state into Redis or a database. Adds complexity. Only do this if you actually need cross-request state.

### Behind a load balancer

A typical production setup.

```
client --> CDN / WAF --> Load balancer --> N replicas of MCP server
                                              |
                                              v
                                          Redis / DB
                                          (if stateful)
```

The load balancer handles TLS termination, the WAF blocks obvious abuse, the replicas serve traffic.

### Health checks

Add a `/health` endpoint that returns 200 if the server can take requests. Most platforms require it for autoscaling and rolling deploys.

```typescript
app.get("/health", (req, res) => res.json({ status: "ok" }));
```

For deeper checks, verify the database is reachable and any required upstream APIs respond.

### Observability

Three things to instrument.

**Logs**. Structured JSON, one line per request and one per error. Ship to a log aggregator (Datadog, Honeycomb, Loki).

**Metrics**. Request rate, error rate, latency p50 and p99 per tool. Histograms work better than averages.

**Traces**. OpenTelemetry tracing if your stack supports it. Lets you see which tool calls are slow.

### Auth in production

Never deploy an HTTP MCP server without auth. Bearer tokens minimum. OAuth 2.1 for public servers.

The reference impl has both modes. Bearer tokens for the simple path, OAuth scaffolding for the more complete one.

## Hybrid servers

A single codebase can support both transports. Switch on an env var at startup.

```typescript
const transport = process.env.TRANSPORT ?? "stdio";

if (transport === "http") {
  await runHttp();
} else {
  await runStdio();
}
```

Same tools, same handlers, different wiring. Useful if you want users to be able to run your server locally for development and also offer a hosted version.

## Versioning

Use semver. Be specific about what counts as a breaking change.

**Major bump**. Tool removed, tool input schema becomes stricter (rejects previously valid inputs), tool output schema removes fields the host might depend on.

**Minor bump**. New tool added, new optional input parameter, new output field.

**Patch bump**. Bug fix, error message improvement, internal refactor.

Document changes in a `CHANGELOG.md`. Hosts often pin specific versions, and a clear changelog helps them upgrade.

## Backwards compatibility

The protocol negotiates capabilities on connect. Older clients should still work with newer servers as long as you don't remove tools.

When you do remove a tool, deprecate first. Keep it for at least one major version with a deprecation notice in its description. Then remove.

## What to read next

You have finished the build track. Move to `04-best-practices/` for the deeper principles, or jump into `05-examples/` to see complete projects.
