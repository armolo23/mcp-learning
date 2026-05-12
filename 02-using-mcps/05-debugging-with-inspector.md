# Debugging with the MCP Inspector

The MCP Inspector is the single most important tool for working with MCP. It is a web-based UI that lets you talk to any MCP server directly, see the raw JSON-RPC messages, and exercise tools without needing a host. Use it for development, debugging, and verification.

## Running it

No install needed. Use npx.

```bash
npx @modelcontextprotocol/inspector
```

That opens a browser UI. From there you connect to a server.

To attach the Inspector to a stdio server in one shot.

```bash
npx @modelcontextprotocol/inspector npx -y @modelcontextprotocol/server-filesystem /tmp
```

The first `npx` is the Inspector itself. Everything after it is the command to launch your server.

To attach to an HTTP server.

```bash
npx @modelcontextprotocol/inspector
```

Then in the UI, pick "Streamable HTTP" and enter the URL.

## What the UI shows

**Tools tab**. Lists every registered tool, lets you call any of them with arbitrary inputs. Form fields are auto-generated from the input schema.

**Resources tab**. Lists every resource the server exposes. Click one to fetch its content.

**Prompts tab**. Lists prompts and lets you instantiate them with arguments.

**Logs**. The raw JSON-RPC traffic in both directions. Indispensable when things go wrong.

**Notifications**. Live stream of server-pushed notifications (`tools/list_changed`, `progress`, etc).

## A typical debugging session

You wrote a tool. It doesn't seem to work in Claude. Steps.

1. Run the Inspector against your server directly. If the tool doesn't even appear there, it never registered correctly. Check the server logs.

2. If the tool appears, call it from the Inspector with the same inputs you tried in Claude. If it fails there, the bug is in the server, not the host.

3. If the Inspector call succeeds but Claude's call fails, look at the Inspector's log of how it framed the request, then compare against what Claude sent. Subtle differences in how arguments are serialized are a common gotcha.

4. If everything works in the Inspector but Claude still acts wrong, the issue is probably the tool description or the input schema. The model is misreading what your tool does. Tighten the description.

## What to look for in the logs

The Inspector shows every JSON-RPC message. Useful patterns to scan for.

**`initialize` response**. Are your capabilities advertised correctly. Are tools, resources, prompts all listed.

**`tools/list` response**. Does each tool have a name, description, inputSchema, and annotations.

**`tools/call` response**. Did it return `content`, `structuredContent`, or both. Is `isError` set when something failed.

**Errors**. Protocol errors (in the `error` field) mean something is wrong with the connection or method routing. Tool errors (`isError: true` in the result) mean your tool ran but reported a failure.

## Testing edge cases

Use the Inspector to deliberately misuse your tool. Send empty strings, oversized inputs, invalid IDs, missing required fields. A good server returns a useful error message every time. If it crashes the process or returns a vague `"error: failed"`, you have work to do.

This is also how you build evals. Run the Inspector through 10 to 20 scenarios per tool, document what should happen, then turn that into a test suite.

## When the Inspector lies

A subtle one. The Inspector talks to your server over the same transport a real host would, but it bypasses any agent reasoning. If your tool requires the model to pass a specific format that nobody told the model about, the Inspector will let you call it successfully (because you can read the schema) while a real model will fail. Always test with a real host as the final step.

## What to read next

`06-security-considerations.md` for the user-side security checklist.
