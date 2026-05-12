# The Client Landscape

This section is about consuming MCP servers. Before you build any, you should know what is on the other side. Below is the state of MCP-aware hosts as of mid-2026.

## First-party Anthropic hosts

**Claude Desktop**. The macOS and Windows app. Loads MCP servers via a JSON config file. Best for personal workflows where you want one or two local tools plus a few remote ones.

**Claude Code**. The terminal CLI for coding agents. Loads MCP servers per-project or per-user. The natural home for dev tools like git, GitHub, Postgres, your linters.

**Claude in Chrome (beta)**. Browses the web on your behalf. Can attach MCP servers for context.

**Cowork**. Desktop tool for file-heavy work. Hosts MCP servers behind the scenes for connectors (Slack, Drive, etc).

**Claude in Excel (beta)**. Spreadsheet agent. Can read MCP-hosted data sources.

## Third-party hosts

**Cursor**. AI-first editor. Native MCP support, configured per-project.

**Zed**. Editor with deep MCP integration for tools and resources.

**Continue**. Open source coding assistant that runs in many editors. Speaks MCP.

**Cline / Roo Code / Aider**. CLI and editor extensions that consume MCP servers.

**Custom hosts**. Anyone can build a host using the official client SDKs. The Claude Agent SDK and the MCP TypeScript / Python SDKs all include client implementations.

## Where servers come from

Three sources, in rough order of popularity.

**Official servers**. The MCP organization maintains reference servers for filesystem, git, GitHub, Postgres, Brave Search, Slack, and others. Open source on github.com/modelcontextprotocol/servers.

**Vendor servers**. Companies are shipping first-party MCP servers. Notion, Linear, Sentry, Cloudflare, Stripe, Figma, and many more publish their own.

**Community servers**. A long tail of homegrown servers wrapping internal tools, niche APIs, and personal scripts.

**Plugins and marketplaces**. Claude Code and Cowork support plugin bundles that package one or more MCP servers plus skills and slash commands. These are the most user-friendly way to install MCPs.

## How a user actually installs an MCP

Three patterns dominate.

**Edit a JSON config file**. The original method. Open `claude_desktop_config.json` or `~/.cursor/mcp.json`, add a server entry, restart the host. Powerful but error-prone.

**Click an install button**. Modern hosts surface a registry UI. Pick a server, click install, done. The host writes the config for you.

**Install a plugin or marketplace bundle**. The bundle declares one or more MCP servers along with their auth requirements. The host installs them as a group.

The next files in this folder walk through each pattern with real configs.

## What to read next

`02-claude-code-setup.md` if you live in the terminal, `03-claude-desktop-setup.md` for the GUI, `04-cursor-and-others.md` for editors.
