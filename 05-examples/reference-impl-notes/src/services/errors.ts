/**
 * Centralized error handling for tool responses.
 *
 * MCP has two error layers.
 * - Protocol errors. JSON-RPC-level. Thrown.
 * - Tool errors. Successful response with isError: true. Returned.
 *
 * Almost everything in this server is a tool error. Use `toolError(...)` to
 * build one. The text is what the model reads, so it must be actionable.
 */

export interface ToolErrorResult {
  [x: string]: unknown;
  isError: true;
  content: Array<{ type: "text"; text: string }>;
}

/**
 * Shape of every successful tool result. Matches what the MCP SDK expects
 * (open-ended via `[x: string]: unknown`). Returning this from a handler
 * makes the type compatible with `server.registerTool` callbacks.
 */
export interface ToolSuccessResult {
  [x: string]: unknown;
  content: Array<{ type: "text"; text: string }>;
  structuredContent?: { [x: string]: unknown };
  isError?: false;
}

export type ToolResult = ToolSuccessResult | ToolErrorResult;

export function toolError(message: string): ToolErrorResult {
  return {
    isError: true,
    content: [{ type: "text", text: `Error. ${message}` }],
  };
}

/**
 * Map an unknown thrown error to a clean text message. Never includes stack
 * traces or internal details. Logs internally instead.
 */
export function describeError(err: unknown): string {
  if (err instanceof NotFoundError) return err.message;
  if (err instanceof ValidationError) return err.message;
  if (err instanceof Error) return err.message;
  return String(err);
}

export class NotFoundError extends Error {
  constructor(what: string) {
    super(`${what} not found.`);
    this.name = "NotFoundError";
  }
}

export class ValidationError extends Error {
  constructor(what: string) {
    super(`Validation failed. ${what}`);
    this.name = "ValidationError";
  }
}

export class AuthError extends Error {
  constructor(reason = "Unauthorized.") {
    super(reason);
    this.name = "AuthError";
  }
}
