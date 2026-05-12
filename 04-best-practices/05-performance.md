# Performance

Tool calls are in the critical path of every agent turn. Slow tools make the entire experience worse. Below are the things that matter.

## Latency budgets

A rough budget for tool calls.

**Fast**. Under 200 ms. Cache hits, simple DB lookups, in-memory queries. The user perceives these as instant.

**Acceptable**. 200 ms to 2 s. Most upstream API calls land here. The user notices but doesn't mind.

**Slow**. 2 s to 10 s. Complex queries, file processing. Show progress.

**Too slow**. Over 10 s. Either make it async (return a job ID, let the model poll) or break it into smaller tools.

## Caching

Cache aggressively where it makes sense.

**In-memory cache for hot read paths**. List of repos for an org, the user's profile. TTL of 30 to 300 seconds is usually fine.

```typescript
const cache = new Map<string, { data: any; expires: number }>();

async function cachedGet(key: string, fn: () => Promise<any>, ttlMs = 60000) {
  const entry = cache.get(key);
  if (entry && entry.expires > Date.now()) return entry.data;
  const data = await fn();
  cache.set(key, { data, expires: Date.now() + ttlMs });
  return data;
}
```

**Per-session cache**. If your server is stateful, cache per-session. Cheap and natural.

**Cross-session cache**. Use Redis or similar. More work but pays off for high-traffic shared data.

**Don't cache mutations**. Always go to source for writes. Invalidate cached reads after a write.

## Concurrency

Multiple tool calls can happen in parallel. Don't serialize them unnecessarily.

```typescript
// Bad. Two sequential calls when they could be parallel
const repo = await getRepo(owner, name);
const issues = await getIssues(owner, name);

// Good
const [repo, issues] = await Promise.all([
  getRepo(owner, name),
  getIssues(owner, name)
]);
```

If a tool fetches data from multiple upstream endpoints, parallelize internally. Cuts latency by the number of dependent calls.

## Connection pooling

Reuse HTTP connections. Both axios and httpx do this by default if you reuse the client instance.

```typescript
// Good. One client, many requests
const api = axios.create({ baseURL: API_URL, timeout: 30000 });
async function call(path) { return api.get(path); }

// Bad. New client per request
async function call(path) { return axios.get(`${API_URL}${path}`, { timeout: 30000 }); }
```

The difference is small per call but adds up over a long-running server.

## Timeouts at every layer

Every external call. Every database query. Every read or write. Timeout is mandatory.

```typescript
const { data } = await axios.get(url, { timeout: 10000 });
```

A request that hangs forever blocks an event loop slot and degrades every other concurrent call. Pick a tight timeout and accept failures over hangs.

## Pagination as a performance tool

Pagination isn't just about context. It's about latency.

A query for 1000 items is usually 10x slower than a query for 100 items. Default low. The model will paginate when it needs to. The first 20 items return in 100 ms instead of 1 s.

## Avoid N+1 queries

The classic mistake. List operations that internally do one query per item.

```typescript
// Bad. N+1
const users = await listUsers();
const enriched = await Promise.all(users.map(u => getUserDetails(u.id)));

// Good. Batched
const users = await listUsersWithDetails();
```

If the upstream API doesn't support batch fetching, ask it to. If you control the upstream, build a batch endpoint. If you don't, at least parallelize with a concurrency limit so you don't saturate the upstream.

```typescript
import pLimit from "p-limit";
const limit = pLimit(5);
const enriched = await Promise.all(users.map(u => limit(() => getUserDetails(u.id))));
```

## Server warmup

Stdio servers cold-start every time the host launches them. Keep imports light and lazy-load anything heavy.

```typescript
// Bad. Heavy import at top level
import * as bigLib from "huge-package";

// Good. Lazy
let bigLib: typeof import("huge-package") | undefined;
async function getBigLib() {
  bigLib ??= await import("huge-package");
  return bigLib;
}
```

For HTTP servers, warmup is less of a concern but still worth being mindful of. Connection pools, DB clients, schema validators. Initialize once at startup, reuse forever.

## Progress reports for long ops

If a tool genuinely takes more than a few seconds, send progress notifications. The host can show a progress bar and the model knows the call hasn't hung.

```typescript
async (params, { sendNotification }) => {
  for (let i = 0; i < items.length; i++) {
    await processItem(items[i]);
    await sendNotification({
      method: "notifications/progress",
      params: { progress: (i + 1) / items.length, message: `Processing ${i + 1} of ${items.length}` }
    });
  }
  // ...
}
```

Use sparingly. Each notification is a network round trip. Send 10 to 20 progress updates total for a long op, not 1000.

## Measuring

You cannot optimize what you don't measure. Track per-tool latency.

```typescript
async function withMetrics(name, fn) {
  const start = Date.now();
  try {
    return await fn();
  } finally {
    metrics.histogram("tool_duration_ms", Date.now() - start, { tool: name });
  }
}
```

p50, p95, p99. If p99 is 50x p50, you have a long tail. Find it.

## What to read next

`06-evaluations.md`.
