#!/usr/bin/env node
/**
 * notes-mcp-server. Entry point.
 *
 * Picks transport based on TRANSPORT env var.
 *   - TRANSPORT=stdio (default). Subprocess for a host like Claude Code.
 *   - TRANSPORT=http. Streamable HTTP for remote use.
 */

import { runStdio } from "./transports/stdio.js";
import { runHttp } from "./transports/http.js";

const transport = (process.env.TRANSPORT ?? "stdio").toLowerCase();

async function main(): Promise<void> {
  if (transport === "http") {
    await runHttp();
  } else if (transport === "stdio") {
    await runStdio();
  } else {
    console.error(`Unknown TRANSPORT='${transport}'. Use 'stdio' or 'http'.`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
