# Testing

Three layers of testing for an MCP server. Unit tests for individual functions. Integration tests that hit the protocol surface. Evals that test how well a model actually uses the server. All three matter.

## Unit tests

Test the pure logic. Tool handlers, helper functions, schema validation.

### TypeScript with Vitest

```typescript
// tests/tools/search.test.ts
import { describe, it, expect, vi } from "vitest";
import { searchNotes } from "../src/tools/search.js";

describe("searchNotes", () => {
  it("returns matching notes for a query", async () => {
    const result = await searchNotes({ query: "mcp", limit: 10, offset: 0 });
    expect(result.structuredContent?.total).toBeGreaterThan(0);
    expect(result.structuredContent?.items[0]).toHaveProperty("title");
  });

  it("returns an error for an oversized query", async () => {
    const result = await searchNotes({ query: "x".repeat(1000), limit: 10, offset: 0 });
    expect(result.isError).toBe(true);
  });
});
```

### Python with pytest

```python
# tests/test_search.py
import pytest
from server import search_notes, SearchInput

@pytest.mark.asyncio
async def test_search_returns_results():
    result = await search_notes(SearchInput(query="mcp", limit=10))
    assert "Results" in result

@pytest.mark.asyncio
async def test_search_rejects_empty_query():
    with pytest.raises(ValueError):
        SearchInput(query="")
```

Unit tests are cheap. Write them as you go.

## Integration tests

Spin up the server, connect a client, exercise the protocol.

```typescript
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

describe("integration", () => {
  it("lists tools and calls one", async () => {
    const transport = new StdioClientTransport({
      command: "node",
      args: ["./dist/index.js"]
    });
    const client = new Client({ name: "test", version: "0.0.0" });
    await client.connect(transport);

    const tools = await client.listTools();
    expect(tools.tools.length).toBeGreaterThan(0);

    const result = await client.callTool({
      name: "notes_search",
      arguments: { query: "test" }
    });
    expect(result.isError).toBeFalsy();
    expect(result.content[0]).toMatchObject({ type: "text" });

    await client.close();
  });
});
```

This catches issues unit tests miss. Schema mismatches between registration and handler. Serialization bugs. Capability negotiation problems. Run integration tests in CI.

## Manual testing with the Inspector

For each tool, run through a manual checklist.

1. Call with valid input. Verify the response shape.
2. Call with missing required fields. Verify a clear error.
3. Call with out-of-range values. Verify validation errors.
4. Call with input that produces an upstream 404. Verify the error message is actionable.
5. Call with input that produces an upstream 500. Verify graceful failure.
6. Check pagination. Call with the default `limit`, then with `limit: 1`, then with high `offset`.

If you do this for every tool before you ship, your server will be solid.

## Evaluations

This is what separates good MCP servers from great ones. An eval is a set of natural-language questions that test whether the model can use your server to accomplish realistic tasks.

The pattern from the mcp-builder skill.

1. Connect a model client to your server with read-only tools enabled.
2. Pose a question in plain English.
3. Let the model use tools to find the answer.
4. Compare the model's answer to the known correct answer.

Write 10 evals per server. Each one should require multiple tool calls (not just one), have a single verifiable answer, and reflect a real use case.

Example eval for a GitHub MCP.

```
Question. Among the issues in anthropics/claude-code with the label
"bug" that were opened in the last 30 days, which issue has the most
comments? Return only the issue number.

Answer. 142
```

To answer that, the model must call `search_issues` with the right filter, sort by comment count, and return the top item. If your `search_issues` tool doesn't support the right filters or sorts, the eval fails. Now you know what to fix.

Store evals as an XML file.

```xml
<evaluation>
  <qa_pair>
    <question>Among the issues in anthropics/claude-code...</question>
    <answer>142</answer>
  </qa_pair>
  <qa_pair>
    <question>Which user has authored the most pull requests in...</question>
    <answer>jane-doe</answer>
  </qa_pair>
</evaluation>
```

A simple harness can iterate, call a model with your server attached, compare answers, and print a pass rate.

## CI setup

A minimum bar.

1. Lint (`eslint` or `ruff`).
2. Type-check (`tsc --noEmit` or `mypy`).
3. Unit tests.
4. Integration tests.
5. Build (`tsc` or `python -m build`).

GitHub Actions workflow in `05-examples/reference-impl-notes/.github/workflows/ci.yml` shows a complete setup.

## Test data

For tools that hit live APIs, you have two options.

**Mocks**. Stub the HTTP layer in tests. Fast, deterministic. Doesn't catch real upstream changes.

**Recorded fixtures**. Use a library like `nock` (Node) or `vcr.py` (Python) to record real HTTP responses once, replay them on test runs. Catches more bugs but requires re-recording when the API changes.

For most servers, mocks are enough. Use real calls in a small set of integration tests that you run less often.

## What to read next

`09-deployment.md` for shipping a server.
