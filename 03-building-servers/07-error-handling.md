# Error Handling

Errors are where servers earn or lose the model's trust. A model can handle errors gracefully if your messages are good. It will spiral into confusion if they are bad.

## Two error layers

MCP has two distinct error paths.

**Protocol errors**. JSON-RPC errors in the `error` field of a response. Method not found, malformed params, parse failures. The model usually cannot fix these. They indicate a bug in the client or the server.

**Tool errors**. A successful JSON-RPC response with `isError: true` in the result. The tool ran but couldn't complete its job. Network failure, 404, validation error, missing permission. The model should see these and try to recover.

Use protocol errors for protocol problems. Use tool errors for business problems.

```typescript
// Good. Network failure is a tool error
return {
  isError: true,
  content: [{ type: "text", text: "Error. Upstream API timed out after 30s. Retry in a few seconds." }]
};

// Wrong. Don't throw a protocol error for a normal upstream failure
throw new McpError(ErrorCode.InternalError, "API failed");
```

## Anatomy of a good error message

A good error message has three parts.

**What happened**. Specific, plain English. Not "Error" or "Internal failure". Tell the model what went wrong.

**Why it might have happened**. Best guess at the cause. Often inferred from the upstream error.

**What to do next**. A concrete suggestion. The model will often follow it.

Examples.

```
Error. The repo 'foo/bar' was not found. The owner or repo name may be wrong.
Try github_search_repos to find the correct name.
```

```
Error. Rate limit exceeded. The API allows 60 requests per hour and we've used all of them.
Wait 30 minutes or use a higher-tier token.
```

```
Error. Invalid date format. Expected ISO 8601 like '2026-05-12'. Got '5/12/2026'.
```

## Mapping upstream errors

Most servers wrap an upstream API. Build a mapping function that turns upstream errors into actionable messages.

```typescript
function mapUpstreamError(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const status = err.response?.status;
    const data = err.response?.data;
    switch (status) {
      case 401:
        return "Error. Auth failed. The API token may be missing or invalid. " +
               "Verify the SERVICE_API_KEY env var.";
      case 403:
        return "Error. Permission denied. The token lacks the required scope. " +
               "Check that the token has 'repo:read' permissions.";
      case 404:
        return `Error. Resource not found. ${data?.message ?? "Check the ID."}`;
      case 429:
        return "Error. Rate limit exceeded. Try again in a few minutes.";
      case 500:
      case 502:
      case 503:
        return "Error. Upstream service is having problems. Retry in a few seconds.";
      default:
        return `Error. API returned status ${status}. ${data?.message ?? ""}`.trim();
    }
  }
  if (err instanceof Error) return `Error. ${err.message}`;
  return "Error. An unexpected failure occurred.";
}
```

Put this in a shared utility. Call it from every tool's catch block.

## Validation errors

Pydantic and Zod give you free input validation. If the model passes invalid arguments, the framework returns a structured error before your handler runs. You don't have to do anything.

What you should do is make your schemas precise. The clearer the constraint (`min`, `max`, `pattern`, `enum`), the better the error message the model sees.

```typescript
z.string().min(1).max(100).regex(/^[a-zA-Z0-9-]+$/, "Only alphanumeric and dashes allowed")
```

When validation fails, the model sees `"Only alphanumeric and dashes allowed"` in the error. It can retry with a corrected value.

## Don't expose internals

Bad.

```typescript
return { isError: true, content: [{ type: "text", text: `Database error: ${err.stack}` }] };
```

This leaks your stack trace, your internal table names, and possibly secrets. It also confuses the model with noise.

Good.

```typescript
log.error("Database error", { error: err });  // log internally
return { isError: true, content: [{ type: "text", text: "Error. Database query failed. Try again or contact support." }] };
```

Log the details server-side. Return a clean message to the client.

## Logging on errors

Every error should produce a structured log line on the server side. Include the tool name, the input args (sanitized), the upstream status if applicable, and the time.

```typescript
log.error("Tool failed", {
  tool: "github_create_issue",
  args: { owner, repo },   // omit body, could be long or sensitive
  status: err.response?.status,
  ts: new Date().toISOString()
});
```

Logs are how you debug production. Take them seriously from day one.

## Graceful degradation

If your tool can succeed partially, return a partial result with a warning. Don't fail the whole call.

Example. A search returns 50 results, but enriching 5 of them with details failed because of a transient error.

```typescript
return {
  content: [{ type: "text", text: formatResults(results) }],
  structuredContent: {
    results,
    warnings: ["5 results could not be enriched. Retry to see full data."]
  }
};
```

The model gets the data it can use and a hint about what to retry.

## Timeouts

Every external call should have a timeout. Default to 30 seconds, drop to 5 to 10 for fast operations.

```typescript
const { data } = await axios.get(url, { timeout: 30000 });
```

A tool that hangs forever is worse than a tool that fails. The model gets no feedback and the host might block waiting.

## Cancellation

The MCP protocol supports cancellation via `notifications/cancelled`. If the client cancels a request, your tool should stop work and clean up. The SDKs expose this through an AbortSignal or similar.

```typescript
async (params, { signal }) => {
  const { data } = await axios.get(url, { signal, timeout: 30000 });
  // ...
}
```

Most simple tools don't need this. Long-running ones (file processing, complex queries) should respect it.

## What to read next

`08-testing.md` for tests, `09-deployment.md` for ops.
