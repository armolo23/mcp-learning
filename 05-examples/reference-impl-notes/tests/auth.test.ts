import { describe, it, expect, beforeEach, vi } from "vitest";

/**
 * Auth tests. The auth module reads NOTES_BEARER_TOKEN at import time, so we
 * use vi.resetModules to re-import after setting the env var.
 */

describe("verifyBearer", () => {
  beforeEach(() => {
    vi.resetModules();
    delete process.env.NOTES_BEARER_TOKEN;
  });

  it("dev mode (no token) accepts all requests", async () => {
    const { verifyBearer } = await import("../src/services/auth.js");
    expect(() => verifyBearer(undefined)).not.toThrow();
    expect(() => verifyBearer("Bearer anything")).not.toThrow();
  });

  it("production mode rejects missing header", async () => {
    process.env.NOTES_BEARER_TOKEN = "secret123";
    const { verifyBearer } = await import("../src/services/auth.js");
    expect(() => verifyBearer(undefined)).toThrow("Missing");
  });

  it("production mode rejects wrong token", async () => {
    process.env.NOTES_BEARER_TOKEN = "secret123";
    const { verifyBearer } = await import("../src/services/auth.js");
    expect(() => verifyBearer("Bearer wrong")).toThrow("Invalid");
  });

  it("production mode accepts correct token", async () => {
    process.env.NOTES_BEARER_TOKEN = "secret123";
    const { verifyBearer } = await import("../src/services/auth.js");
    expect(() => verifyBearer("Bearer secret123")).not.toThrow();
  });
});
