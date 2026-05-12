# Authentication Patterns

How your server authenticates depends on how it is deployed and what it talks to.

## Two distinct auth concerns

Servers have two boundaries.

**Inbound auth**. How the host (or its user) proves they are allowed to use your server.

**Outbound auth**. How your server proves to the upstream system (the API it wraps) that it has permission.

These are independent. A local stdio server skips inbound auth entirely (the host launched it, so the user already authorized it) but still needs outbound auth to talk to GitHub or Slack. A remote HTTP server needs both.

## Inbound auth for stdio

stdio servers run as a subprocess of the host. The host already authenticated the user (they're using the host). No additional inbound auth is needed.

But the server still needs upstream credentials, and those have to come from somewhere. The standard pattern.

```json
// claude_desktop_config.json
{
  "mcpServers": {
    "github": {
      "command": "node",
      "args": ["./dist/index.js"],
      "env": { "GITHUB_TOKEN": "${GITHUB_TOKEN}" }
    }
  }
}
```

The host passes env vars to the subprocess. The server reads them on startup.

```typescript
const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.error("ERROR: GITHUB_TOKEN env var required");
  process.exit(1);
}
```

Fail loudly if the token is missing. Do not silently start and break later.

## Inbound auth for Streamable HTTP

Remote servers must authenticate every request. You cannot trust the network.

### Option 1. Bearer tokens

Simplest pattern. The host sends `Authorization: Bearer <token>` on every request. The server validates the token.

```typescript
app.use((req, res, next) => {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing bearer token" });
  }
  const token = auth.slice(7);
  if (!isValidToken(token)) {
    return res.status(401).json({ error: "Invalid token" });
  }
  req.user = lookupUserFromToken(token);
  next();
});
```

Good for internal use. The team distributes tokens out of band. Rotate periodically.

### Option 2. OAuth 2.1 with resource indicators

The protocol-recommended pattern for production. The host walks the user through an OAuth flow, gets a token scoped to your server, and presents it.

Critical detail. The OAuth audience claim must identify your server specifically. Do not accept any valid OAuth token from your IdP. Accept only tokens issued for this server.

```typescript
const claims = await verifyJwt(token, { audience: "https://mcp.mycompany.com" });
if (!claims) return res.status(401).json({ error: "Invalid token" });
```

Otherwise an attacker can replay a token issued for a different service.

The spec is opinionated. OAuth 2.1, PKCE for public clients, dynamic client registration. The Auth0 blog post linked in `06-reference/03-resources-and-links.md` is the authoritative writeup.

### Option 3. mTLS

Mutual TLS for service-to-service. Both ends present certificates. Higher operational cost but no shared secrets travel over the wire.

Used for internal MCP gateways and enterprise deployments. Less common in public servers.

## Origin header validation

The spec requires it on all HTTP servers. Your server must reject requests with unexpected `Origin` headers.

```typescript
const allowedOrigins = new Set([
  "https://mycompany.com",
  "https://claude.ai",
  "vscode-webview://*"
]);

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && !isAllowed(origin, allowedOrigins)) {
    return res.status(403).json({ error: "Origin not allowed" });
  }
  next();
});
```

This defends against DNS rebinding. A malicious page in the user's browser tries to make cross-origin requests to your local MCP server. Origin validation blocks it.

## Outbound auth patterns

### API keys

The simplest. Read from env, pass on every request.

```typescript
const api = axios.create({
  baseURL: "https://api.service.com",
  headers: { "Authorization": `Bearer ${process.env.SERVICE_API_KEY}` }
});
```

### OAuth on behalf of users

If your server acts on behalf of an authenticated user (not the server itself), you need per-user tokens.

Pattern. On inbound auth, identify the user. Look up their stored OAuth token for the upstream service. Use it for the call. Refresh if expired.

```typescript
async function callUpstream(userId: string, ...args) {
  let token = await tokenStore.get(userId);
  if (token.expiresAt < Date.now()) {
    token = await refreshToken(userId, token.refreshToken);
    await tokenStore.set(userId, token);
  }
  return axios.get(url, { headers: { Authorization: `Bearer ${token.accessToken}` } });
}
```

The token store can be Redis, Postgres, anything that persists across requests. Never bake user tokens into env vars.

### Service accounts

If your server is a backend for one tenant (one company's internal use), a service account is fine. Get a long-lived credential, store it as an env var or in a secret manager, use it for everything.

## Secrets management

A few rules.

**Never commit secrets to git**. Use `.gitignore` for `.env`. Use a secret manager for production (AWS Secrets Manager, GCP Secret Manager, Hashicorp Vault).

**Don't log tokens**. Redact them in logs.

```typescript
log.info(`Got response from ${url} status=${response.status}`);
// not log.info(`Headers: ${JSON.stringify(response.headers)}`)
```

**Rotate periodically**. Tokens that never rotate are tokens you cannot revoke when something leaks. Plan for rotation from the start.

## Where this lives in the reference impl

See `05-examples/reference-impl-notes/src/services/auth.ts` for a working example of bearer token validation with proper error handling and a fallback to an in-memory token for development.

## What to read next

`07-error-handling.md` for error semantics, `08-testing.md` for tests.
