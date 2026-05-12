# Claude Code Setup

Claude Code is the natural place to start using MCP servers if you write code. It is a terminal-native agent and most dev workflows already live there.

## Two scopes

**User scope** (`~/.claude/settings.json` or the user config). Servers available in every project. Good for personal tools like a notes server or a search server.

**Project scope** (`.mcp.json` or `.claude/settings.json` at the repo root). Servers available only when you run Claude Code in that directory. Good for project-specific tools, like a database connection for one app or a CI helper for one repo.

Project scope wins when both define the same server name.

## Adding a server with the CLI

The easiest way is the built-in command.

```bash
claude mcp add filesystem --scope user -- npx -y @modelcontextprotocol/server-filesystem /Users/you/Documents
```

That registers a stdio server named `filesystem` that runs the official filesystem server scoped to your Documents folder.

For HTTP servers.

```bash
claude mcp add my-api --transport http --url https://my-api.example.com/mcp --header "Authorization=Bearer $TOKEN"
```

List what is registered.

```bash
claude mcp list
```

Remove a server.

```bash
claude mcp remove filesystem
```

## Adding a server by hand

If you prefer editing config directly, the project-scope file looks like this.

```json
{
  "mcpServers": {
    "github": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-github"],
      "env": { "GITHUB_PERSONAL_ACCESS_TOKEN": "ghp_xxx" }
    },
    "postgres": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-postgres", "postgresql://localhost/mydb"]
    }
  }
}
```

For HTTP servers use the `url` form instead of `command`.

```json
{
  "mcpServers": {
    "internal-tools": {
      "url": "https://tools.internal.company.com/mcp",
      "headers": { "Authorization": "Bearer ${INTERNAL_TOKEN}" }
    }
  }
}
```

The `${VAR}` syntax pulls from environment variables, so secrets stay out of the config file.

## Verifying it works

Start a Claude Code session, then ask the agent what tools it has access to. If your server registered correctly, its tools show up in the list. If not, run.

```bash
claude mcp logs <server-name>
```

That dumps the stderr from the server subprocess. Most setup failures show up there.

## Plugins and slash commands

Plugins bundle MCP servers with skills, slash commands, and hooks. Install one with.

```bash
claude plugin install <plugin-name>
```

The plugin's manifest lists the MCP servers it needs, and the host wires them up. This is the cleanest way to ship a curated set of tools to a team. Your plugins are visible at `claude plugin list`.

## Permissions

Claude Code asks before running any tool by default. You can configure permissions per server in `~/.claude/settings.json`.

```json
{
  "permissions": {
    "allow": ["mcp__filesystem__read_file", "mcp__github__list_issues"],
    "deny": ["mcp__filesystem__delete_file"]
  }
}
```

Tool names in permissions take the form `mcp__<server-name>__<tool-name>`.

## What to read next

`05-debugging-with-inspector.md` to learn the MCP Inspector, which is essential when servers misbehave.
