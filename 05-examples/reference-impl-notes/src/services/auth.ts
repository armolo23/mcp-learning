/**
 * Bearer-token auth for the HTTP transport.
 *
 * Two operating modes.
 *
 * 1. Production. NOTES_BEARER_TOKEN is set. Every HTTP request must include
 *    `Authorization: Bearer <token>` matching this value.
 *
 * 2. Local dev. NOTES_BEARER_TOKEN is unset. Requests are accepted without
 *    auth, but the server binds to 127.0.0.1 only and prints a loud warning.
 *
 * stdio transport skips this entirely. The host launched the subprocess, so
 * the user is already authorized.
 *
 * For real OAuth 2.1 you would replace `verifyBearer` with JWT validation
 * (jose, jsonwebtoken) and check the `aud` claim matches your server URL.
 */

import type { Request, Response, NextFunction } from "express";
import { AuthError } from "./errors.js";

const TOKEN = process.env.NOTES_BEARER_TOKEN;
const DEV_MODE = !TOKEN;

if (DEV_MODE) {
  console.error(
    "WARNING. NOTES_BEARER_TOKEN is not set. Running in unauthenticated dev mode. " +
      "Do not expose this server beyond 127.0.0.1."
  );
}

export function verifyBearer(authHeader: string | undefined): void {
  if (DEV_MODE) return;
  if (!authHeader?.startsWith("Bearer ")) {
    throw new AuthError("Missing or malformed Authorization header.");
  }
  const provided = authHeader.slice("Bearer ".length).trim();
  if (provided !== TOKEN) {
    throw new AuthError("Invalid bearer token.");
  }
}

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  try {
    verifyBearer(req.headers.authorization);
    next();
  } catch (err) {
    res.status(401).json({
      error: err instanceof AuthError ? err.message : "Unauthorized",
    });
  }
}
