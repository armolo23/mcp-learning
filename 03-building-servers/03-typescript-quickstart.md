# TypeScript Quickstart

Same goal as the Python quickstart, in TypeScript using the official MCP SDK.

## The shape

A TS MCP server has these pieces.

1. Import `McpServer` from `@modelcontextprotocol/sdk`.
2. Initialize with a name and version.
3. Define Zod schemas for tool inputs.
4. Register tools with `server.registerTool(...)`.
5. Connect to a transport and run.

## Hello server

`src/index.ts`.

```typescript
#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const server = new McpServer({
  name: "hello-mcp-server",
  version: "1.0.0"
});

const GreetInputSchema = z.object({
  name: z.string()
    .min(1, "Name is required")
    .max(100, "Name too long")
    .describe("The person to greet")
}).strict();

server.registerTool(
  "hello_greet",
  {
    title: "Greet a person",
    description: `Return a friendly greeting for the given name.

Args:
  - name (string): The person to greet, 1-100 chars

Returns:
  A greeting string like "Hello, <name>. Welcome to MCP."

Examples:
  - Use when the user asks to greet someone.
  - Don't use for formal letters.`,
    inputSchema: GreetInputSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false
    }
  },
  async (params) => {
    const text = `Hello, ${params.name}. Welcome to MCP.`;
    return {
      content: [{ type: "text", text }],
      structuredContent: { greeting: text }
    };
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("hello-mcp-server running via stdio");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
```

Build and run.

```bash
npm run build
node dist/index.js
```

Or in dev mode without building.

```bash
npm run dev
```

Test with the Inspector.

```bash
npx @modelcontextprotocol/inspector node dist/index.js
```

## A more realistic tool

Wrap the same weather API.

```typescript
import axios from "axios";

const ForecastInputSchema = z.object({
  latitude: z.number().min(-90).max(90).describe("Latitude in decimal degrees"),
  longitude: z.number().min(-180).max(180).describe("Longitude in decimal degrees")
}).strict();

server.registerTool(
  "weather_get_forecast",
  {
    title: "Get weather forecast",
    description: `Fetch a 7-day forecast for the given coordinates.

Uses open-meteo.com. No API key required.

Args:
  - latitude (number): -90 to 90
  - longitude (number): -180 to 180

Returns:
  Markdown-formatted forecast with daily highs, lows, and precipitation.`,
    inputSchema: ForecastInputSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true
    }
  },
  async (params) => {
    try {
      const { data } = await axios.get("https://api.open-meteo.com/v1/forecast", {
        params: {
          latitude: params.latitude,
          longitude: params.longitude,
          daily: "temperature_2m_max,temperature_2m_min,precipitation_sum",
          timezone: "auto"
        },
        timeout: 15000
      });

      const daily = data.daily;
      const lines = [`# 7-Day Forecast (${params.latitude}, ${params.longitude})`, ""];
      daily.time.forEach((date: string, i: number) => {
        lines.push(`## ${date}`);
        lines.push(`- High: ${daily.temperature_2m_max[i]}°C`);
        lines.push(`- Low: ${daily.temperature_2m_min[i]}°C`);
        lines.push(`- Precipitation: ${daily.precipitation_sum[i]} mm`);
        lines.push("");
      });

      const text = lines.join("\n");
      return {
        content: [{ type: "text", text }],
        structuredContent: { daily }
      };
    } catch (err) {
      return {
        content: [{
          type: "text",
          text: axios.isAxiosError(err)
            ? `Error. Forecast API returned status ${err.response?.status ?? "unknown"}.`
            : `Error. Unexpected failure: ${String(err)}`
        }]
      };
    }
  }
);
```

## Patterns to internalize

**Zod schemas with `.strict()`**. Forbids extra fields. Catches typos in the model's tool call early.

**Always `.describe()` each field**. The description goes into the schema the model sees. Vague schemas produce vague tool calls.

**Use `registerTool`, not the old `tool()` API**. The old API still works but is deprecated. New code should use `registerTool`.

**Return both content and structuredContent**. Text for the model, structured for the host UI.

**Service prefix in names**. `weather_get_forecast` not `get_forecast`.

**console.error for logs**. Same rule as Python. stdout is reserved for protocol messages on stdio. Use stderr.

**Type-narrow errors before reading fields**. `axios.isAxiosError(err)` instead of casting. `err instanceof Error` for generic ones. Never `(err as any).message`.

## Where to go next

`04-tool-design.md` for principles. `06-auth-patterns.md` for credentials. Or jump to `05-examples/typescript-filesystem/` for a complete project.
