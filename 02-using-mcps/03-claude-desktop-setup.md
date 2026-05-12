# Claude Desktop Setup

Claude Desktop is the GUI app for macOS and Windows. It is the most user-friendly host for MCP. Configuration lives in a JSON file.

## Config file location

**macOS**. `~/Library/Application Support/Claude/claude_desktop_config.json`

**Windows**. `%APPDATA%\Claude\claude_desktop_config.json`

If the file does not exist, create it. It is plain JSON.

## Minimal example

```json
{
  "mcpServers": {
    "filesystem": {
      "command": "npx",
      "args": [
        "-y",
        "@modelcontextprotocol/server-filesystem",
        "/Users/you/Documents",
        "/Users/you/Downloads"
      ]
    }
  }
}
```

Save the file, fully quit Claude Desktop (cmd-Q, not just close the window), reopen. The hammer icon in the message composer shows registered tools.

## Multiple servers

You can register as many as you want. They run as separate subprocesses.

```json
{
  "mcpServers": {
    "filesystem": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "/Users/you/Documents"]
    },
    "github": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-github"],
      "env": { "GITHUB_PERSONAL_ACCESS_TOKEN": "ghp_xxx" }
    },
    "sqlite": {
      "command": "uvx",
      "args": ["mcp-server-sqlite", "--db-path", "/Users/you/data.db"]
    }
  }
}
```

## Common runners

The `command` field is whatever launches the server. The four you will see most often.

**`npx`**. For Node-based servers published to npm. The `-y` flag auto-accepts the install prompt.

**`uvx`**. For Python servers using the uv package manager. Fast, no manual venv setup.

**`docker`**. For containerized servers. `"command": "docker", "args": ["run", "-i", "--rm", "..."]`.

**Direct paths**. For local servers you wrote. `"command": "/path/to/your/server", "args": []` or `"command": "node", "args": ["/path/to/your/server.js"]`.

## Environment variables

API keys and secrets go in the `env` field of the server entry, not in the args.

```json
{
  "mcpServers": {
    "stripe": {
      "command": "node",
      "args": ["/path/to/stripe-mcp-server/dist/index.js"],
      "env": {
        "STRIPE_API_KEY": "sk_live_xxx",
        "LOG_LEVEL": "info"
      }
    }
  }
}
```

These vars are passed to the subprocess. They do not leak to other servers.

## HTTP servers in Claude Desktop

Newer versions of Claude Desktop support remote MCP servers over HTTP. The shape is.

```json
{
  "mcpServers": {
    "company-tools": {
      "url": "https://mcp.mycompany.com/mcp",
      "headers": {
        "Authorization": "Bearer secret-token-here"
      }
    }
  }
}
```

If the server requires OAuth, modern Claude Desktop walks you through a browser-based flow on first use.

## Troubleshooting

**Hammer icon does not show your tools**. Quit Claude Desktop fully and relaunch. The config is only read at startup.

**Server appears but tools fail**. Open the developer console (cmd-option-i on Mac) and check the logs. You can also check `~/Library/Logs/Claude/mcp*.log`.

**Subprocess won't start**. Try running the exact same `command args` in your terminal. Most failures are PATH issues or missing dependencies that you can reproduce manually.

## What to read next

`04-cursor-and-others.md` for editor setup, or `05-debugging-with-inspector.md` for the Inspector tool.
