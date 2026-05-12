#!/usr/bin/env node
/**
 * hello-mcp-server. A minimal MCP server in TypeScript.
 *
 * Three tools. All read-only. No external calls.
 *
 * Run.
 *   npm run build && node dist/index.js
 *
 * Dev mode (auto-reload).
 *   npm run dev
 *
 * Inspector.
 *   npx @modelcontextprotocol/inspector node dist/index.js
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const server = new McpServer({
  name: "hello-mcp-server",
  version: "0.1.0",
});

// --- Schemas ---------------------------------------------------------------

const GreetInputSchema = z
  .object({
    name: z
      .string()
      .min(1, "Name is required")
      .max(100, "Name too long")
      .describe("The person to greet, e.g. 'Armon'"),
    formal: z
      .boolean()
      .default(false)
      .describe("Use formal greeting. Default false."),
  })
  .strict();

const EchoInputSchema = z
  .object({
    message: z
      .string()
      .max(10000, "Message too long")
      .describe("Any string to echo back"),
  })
  .strict();

const AddInputSchema = z
  .object({
    a: z.number().describe("First number"),
    b: z.number().describe("Second number"),
  })
  .strict();

// --- Tools ----------------------------------------------------------------

server.registerTool(
  "hello_greet",
  {
    title: "Greet a person",
    description: `Return a friendly or formal greeting for the given name.

Args
  - name (string, required). The person to greet, 1 to 100 chars.
  - formal (boolean, optional). Use formal greeting. Default false.

Returns
  Plain text greeting.

Examples
  - Use when the user asks to greet someone by name.
  - Do not use for letters, emails, or longer text.`,
    inputSchema: GreetInputSchema.shape,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  async ({ name, formal }) => {
    const text = formal
      ? `Good day, ${name}. Pleased to make your acquaintance.`
      : `Hello, ${name}. Welcome to MCP.`;
    return {
      content: [{ type: "text", text }],
      structuredContent: { greeting: text },
    };
  }
);

server.registerTool(
  "hello_echo",
  {
    title: "Echo a message",
    description: `Echo the input message back unchanged.

Useful for connection testing. If a call to this tool returns the exact same
text that was sent, the connection is healthy.

Args
  - message (string, required). Max 10000 chars.

Returns
  The same string that was sent.`,
    inputSchema: EchoInputSchema.shape,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  async ({ message }) => ({
    content: [{ type: "text", text: message }],
    structuredContent: { echoed: message },
  })
);

server.registerTool(
  "hello_add",
  {
    title: "Add two numbers",
    description: `Add two numbers and return the sum.

Demonstrates how to handle numeric tool inputs.

Args
  - a (number, required).
  - b (number, required).

Returns
  The sum as a number in structuredContent and as a string in content.`,
    inputSchema: AddInputSchema.shape,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  async ({ a, b }) => {
    const sum = a + b;
    return {
      content: [{ type: "text", text: String(sum) }],
      structuredContent: { sum },
    };
  }
);

// --- Run ------------------------------------------------------------------

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("hello-mcp-server running via stdio");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
