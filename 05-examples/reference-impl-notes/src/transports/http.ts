/**
 * Streamable HTTP transport entry.
 *
 * Stateless mode. A fresh transport is created per request, so any replica
 * can handle any request. No sticky sessions needed.
 *
 * Security.
 * - Bearer-token auth (or unauthenticated dev mode if NOTES_BEARER_TOKEN unset).
 * - Origin header validation against ALLOWED_ORIGINS.
 * - Binds to HTTP_BIND (default 127.0.0.1) for local dev safety.
 */

import express, { type Request, type Response } from "express";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { buildServer } from "../server.js";
import { authMiddleware } from "../services/auth.js";
import { ALLOWED_ORIGINS, HTTP_BIND, HTTP_PORT } from "../constants.js";

function originAllowed(origin: string | undefined): boolean {
  if (!origin) return true; // Same-origin requests omit Origin
  return ALLOWED_ORIGINS.some((allowed) => {
    if (allowed === origin) return true;
    // Allow simple wildcard for scheme-less localhost matching
    return false;
  });
}

export async function runHttp(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  // Origin check (required by MCP spec for HTTP transports)
  app.use((req: Request, res: Response, next) => {
    const origin = req.headers.origin;
    if (!originAllowed(origin)) {
      res.status(403).json({ error: `Origin '${origin}' not allowed` });
      return;
    }
    next();
  });

  // Health endpoint. Not protected by auth so load balancers can hit it.
  app.get("/health", (_req, res) => {
    res.json({ status: "ok", server: "notes-mcp-server" });
  });

  // MCP endpoint
  app.post("/mcp", authMiddleware, async (req: Request, res: Response) => {
    try {
      const server = buildServer();
      const transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
        enableJsonResponse: true,
      });
      res.on("close", () => {
        transport.close().catch(() => {
          /* no-op */
        });
      });
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (err) {
      console.error("HTTP handler failure", err);
      if (!res.headersSent) {
        res.status(500).json({ error: "Internal server error" });
      }
    }
  });

  await new Promise<void>((resolve) => {
    app.listen(HTTP_PORT, HTTP_BIND, () => {
      console.error(
        `notes-mcp-server running on http://${HTTP_BIND}:${HTTP_PORT}/mcp ` +
          `(health http://${HTTP_BIND}:${HTTP_PORT}/health)`
      );
      resolve();
    });
  });
}
