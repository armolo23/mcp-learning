# Deploy Guide

How to run this server in three contexts.

## Local stdio (for Claude Code or Claude Desktop)

After `npm run build`.

```bash
node /absolute/path/to/dist/index.js
```

The server reads its data from `./notes.db` by default. Override with `NOTES_DB_PATH=/some/path/notes.db`.

Add to Claude Code.

```bash
claude mcp add notes --scope user -- node /absolute/path/to/dist/index.js
```

Or to Claude Desktop, add to `claude_desktop_config.json`.

```json
{
  "mcpServers": {
    "notes": {
      "command": "node",
      "args": ["/absolute/path/to/dist/index.js"],
      "env": { "NOTES_DB_PATH": "/Users/you/Documents/notes.db" }
    }
  }
}
```

## Local HTTP (for testing remote setup)

```bash
TRANSPORT=http NOTES_BEARER_TOKEN=$(openssl rand -hex 32) npm start
```

The token is printed to stderr by openssl. Use it for `Authorization: Bearer <token>` on every request.

The server binds to `127.0.0.1:3000` by default. Test the health endpoint.

```bash
curl http://localhost:3000/health
```

Should return `{"status":"ok",...}`.

## Containerized HTTP (production-style)

Build the image.

```bash
docker build -t notes-mcp-server .
```

Run it.

```bash
docker run -d --name notes \
  -p 127.0.0.1:3000:3000 \
  -e NOTES_BEARER_TOKEN=$(openssl rand -hex 32) \
  -e ALLOWED_ORIGINS="https://claude.ai,https://app.cursor.so" \
  -v $(pwd)/data:/app/data \
  -e NOTES_DB_PATH=/app/data/notes.db \
  notes-mcp-server
```

Mounting `/app/data` keeps the SQLite file outside the container. Bind to `127.0.0.1:3000` on the host so it's not exposed publicly. Front with a reverse proxy (nginx, Caddy, or a cloud load balancer) for TLS.

## Cloud deploy. Fly.io as an example

`fly.toml`.

```toml
app = "notes-mcp"
primary_region = "iad"

[build]
  dockerfile = "Dockerfile"

[env]
  TRANSPORT = "http"
  HTTP_BIND = "0.0.0.0"
  PORT = "3000"
  ALLOWED_ORIGINS = "https://claude.ai,https://app.cursor.so"

[[services]]
  http_checks = []
  internal_port = 3000
  protocol = "tcp"

  [[services.ports]]
    handlers = ["http"]
    port = 80
  [[services.ports]]
    handlers = ["tls", "http"]
    port = 443

  [[services.tcp_checks]]
    interval = "15s"
    timeout = "2s"

  [[services.http_checks]]
    path = "/health"
    interval = "30s"
    timeout = "2s"

[[mounts]]
  source = "notes_data"
  destination = "/app/data"
```

Then.

```bash
fly launch --copy-config --yes
fly volumes create notes_data --size 1
fly secrets set NOTES_BEARER_TOKEN=$(openssl rand -hex 32)
fly secrets set NOTES_DB_PATH=/app/data/notes.db
fly deploy
```

Verify.

```bash
curl https://notes-mcp.fly.dev/health
```

Use the server in Claude Code.

```bash
claude mcp add notes-remote --transport http \
  --url https://notes-mcp.fly.dev/mcp \
  --header "Authorization=Bearer <your-token>"
```

## Scaling

Stateless mode means you can scale horizontally without thinking.

```bash
fly scale count 3
```

Three replicas, each behind the same load balancer. Sessions are not pinned because there are no sessions.

If you switch to stateful mode (passing `sessionIdGenerator` to `StreamableHTTPServerTransport`), you must either pin requests by session ID at the LB or move session state into Redis.

## Backups

The SQLite file is the entire data set. Back it up.

```bash
# On the host
sqlite3 /app/data/notes.db ".backup /app/data/notes.backup.db"
```

A nightly cron job uploading `notes.backup.db` to S3 is enough for most deployments.

## Migrations

The schema lives in `schema.sql` and is applied idempotently at startup. For real migrations, use a tool like `dbmate` or `node-pg-migrate` with versioned migration files. The reference impl does not need that complexity.

## Observability

Wire the logs to your aggregator. The server prints to stderr in plain text by default. To upgrade.

```typescript
import pino from "pino";
const log = pino({ level: process.env.LOG_LEVEL ?? "info" });
```

Replace `console.error` calls with `log.info`, `log.warn`, `log.error`.

Add metrics with `prom-client` and expose `/metrics` for Prometheus scraping. For a real service you want at minimum.

- Request rate.
- Error rate (broken down by tool).
- Latency p50, p95, p99 (per tool).
- DB query duration.

## Rolling out a new version

Standard zero-downtime pattern.

1. Deploy new image to one replica.
2. Wait for it to pass health checks.
3. Drain the old replica.
4. Repeat for remaining replicas.

`fly deploy --strategy rolling` does this for you. Most container platforms support it.
