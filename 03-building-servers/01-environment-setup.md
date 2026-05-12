# Environment Setup

Before you build a server, get your tooling right. This page is the boring foundation. Doing it correctly now saves a day of debugging later.

## Python environment

Recommended toolchain.

**Python 3.10 or newer**. The MCP SDK and FastMCP rely on modern type hints and async features.

**uv**. The fast Python package manager. Replaces pip plus virtualenv plus pipx. Install with.

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh
```

Then for any MCP project.

```bash
mkdir my_mcp && cd my_mcp
uv init
uv add "mcp[cli]" httpx pydantic
```

`mcp[cli]` is the official Python SDK with FastMCP and the development server. `httpx` is the async HTTP client. `pydantic` for input validation (already a transitive dep of `mcp` but listing it is cleaner).

To run a server.

```bash
uv run python server.py
```

To test in the Inspector.

```bash
npx @modelcontextprotocol/inspector uv run python server.py
```

## TypeScript environment

Recommended toolchain.

**Node 18 or newer**. Required by the SDK.

**npm or pnpm**. Either works. pnpm is faster and disk-friendlier.

**tsx**. For running TS without a build step during development.

Setup.

```bash
mkdir my-mcp-server && cd my-mcp-server
npm init -y
npm install @modelcontextprotocol/sdk zod
npm install -D typescript tsx @types/node
```

Add a tsconfig.json.

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "Node16",
    "moduleResolution": "Node16",
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "declaration": true,
    "sourceMap": true
  },
  "include": ["src/**/*"]
}
```

Add useful scripts to package.json.

```json
{
  "type": "module",
  "main": "dist/index.js",
  "scripts": {
    "build": "tsc",
    "dev": "tsx watch src/index.ts",
    "start": "node dist/index.js"
  }
}
```

Run in dev mode.

```bash
npm run dev
```

Inspector against dev server.

```bash
npx @modelcontextprotocol/inspector npm run dev
```

## Pick a transport

For your first server, start with stdio. It is simpler and the bulk of the work is in tool design, not transport plumbing.

When you are ready to deploy a remote server, switch to Streamable HTTP. Keep the tool code the same and swap the transport wiring at startup. The example projects in `05-examples/` show both patterns.

## What about Docker

Docker is useful for two things.

**Distributing**. If your server has system dependencies, shipping a Docker image is easier than asking users to install them.

**Sandboxing**. Running a server in a container limits its blast radius.

You do not need Docker to start. Add it later if your server takes off or has heavy dependencies.

## What to read next

`02-python-quickstart.md` if you picked Python, `03-typescript-quickstart.md` if you picked TypeScript.
