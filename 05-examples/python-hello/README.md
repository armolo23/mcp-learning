# python-hello

The smallest possible FastMCP server. One file, three tools.

## Tools

- `hello_greet` (name, formal). Returns a greeting.
- `hello_echo` (message). Returns input unchanged.
- `hello_add` (a, b). Returns the sum.

All read-only, no external calls, no auth.

## Run

```bash
uv sync
uv run python server.py
```

stdio servers wait silently. That's correct. Test in the Inspector.

```bash
npx @modelcontextprotocol/inspector uv run python server.py
```

Open the URL it prints, switch to the Tools tab, call any of the three.

## Add to Claude Code

```bash
claude mcp add hello --scope user -- uv --directory /absolute/path/to/python-hello run python server.py
```

Restart Claude Code. Ask the agent to greet you.

## Add to Claude Desktop

Edit `~/Library/Application Support/Claude/claude_desktop_config.json`.

```json
{
  "mcpServers": {
    "hello": {
      "command": "uv",
      "args": [
        "--directory", "/absolute/path/to/python-hello",
        "run", "python", "server.py"
      ]
    }
  }
}
```

Restart Claude Desktop.

## What to study

Look at how Pydantic models become the tool input schema automatically. Look at how the docstring becomes the tool description. Look at how annotations declare safety hints. That's most of what you need to know about FastMCP.
