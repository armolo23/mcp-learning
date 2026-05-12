# Cursor and Other Hosts

A quick tour of the other major MCP-aware hosts.

## Cursor

Cursor uses `~/.cursor/mcp.json` for global servers and `.cursor/mcp.json` in a project for project-specific ones. Same shape as Claude Desktop.

```json
{
  "mcpServers": {
    "filesystem": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "/Users/you/Code"]
    }
  }
}
```

Cursor's tool-permission UI lets you toggle each tool on or off per project. Cmd-shift-J opens settings.

## Zed

Zed lists MCP servers in its settings JSON, under `context_servers`.

```json
{
  "context_servers": {
    "filesystem": {
      "command": {
        "path": "npx",
        "args": ["-y", "@modelcontextprotocol/server-filesystem", "/Users/you/Code"]
      }
    }
  }
}
```

Zed surfaces resources and prompts as first-class UI elements. Right-click in the agent panel to see what is available.

## Continue

Continue is a multi-editor assistant. Its MCP config lives in `~/.continue/config.yaml`.

```yaml
mcpServers:
  - name: filesystem
    command: npx
    args:
      - -y
      - "@modelcontextprotocol/server-filesystem"
      - /Users/you/Code
```

Continue then exposes those tools in any of its supported editors (VSCode, JetBrains).

## Building your own host

If you want to embed MCP into a custom agent, the official SDKs include client libraries.

```typescript
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const transport = new StdioClientTransport({
  command: "npx",
  args: ["-y", "@modelcontextprotocol/server-filesystem", "/tmp"]
});

const client = new Client({ name: "my-agent", version: "1.0.0" });
await client.connect(transport);

const tools = await client.listTools();
const result = await client.callTool({
  name: "read_file",
  arguments: { path: "/tmp/hello.txt" }
});
```

The Python SDK has the same pattern with `mcp.client`. The Claude Agent SDK wraps this further and handles the agent loop for you.

## Plugin marketplaces

For Claude Code and Cowork specifically, plugins bundle one or more MCP servers with skills and commands. A plugin manifest looks like this.

```json
{
  "name": "github-tools",
  "version": "1.0.0",
  "mcp_servers": [
    {
      "name": "github",
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-github"]
    }
  ],
  "skills": ["./skills/code-review"]
}
```

A user installs the plugin once and gets the MCPs plus the rest of the bundle. This is the preferred way to ship integrations to teams.

## What to read next

`05-debugging-with-inspector.md`.
