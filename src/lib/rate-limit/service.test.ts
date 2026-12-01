import { describe, expect, it, vi } from "vitest";
import { enforceRateLimit } from "./service";

function createRpcClient(result: {
  data: Array<{ allowed: boolean; remaining: number; retry_after_seconds: number }> | null;
  error: { message: string } | null;
}) {
  return {
    rpc: vi.fn().mockResolvedValue(result),
  };
}

describe("enforceRateLimit", () => {
  it("allows a valid organization request and calls the database RPC", async () => {
    const client = createRpcClient({
      data: [{ allowed: true, remaining: 99, retry_after_seconds: 0 }],
      error: null,
    });

    await expect(
      enforceRateLimit(client as never, { type: "org", organizationId: "org-1" }, "api"),
    ).resolves.toEqual({ allowed: true, remaining: 99, retryAfterSeconds: 0 });

    expect(client.rpc).toHaveBeenCalledWith("enforce_rate_limit", {
      p_scope_type: "org",
      p_scope_key: "org-1",
      p_bucket: "api",
      p_limit: 100,
      p_window_seconds: 60,
    });
  });

  it("returns a denied decision and retry delay when the limit is exceeded", async () => {
    const client = createRpcClient({
      data: [{ allowed: false, remaining: 0, retry_after_seconds: 37 }],
      error: null,
    });

    await expect(
      enforceRateLimit(client as never, { type: "org", organizationId: "org-1" }, "ai"),
    ).resolves.toEqual({ allowed: false, remaining: 0, retryAfterSeconds: 37 });
  });

  it("uses the IP scope for unauthenticated requests", async () => {
    const client = createRpcClient({
      data: [{ allowed: true, remaining: 9, retry_after_seconds: 0 }],
      error: null,
    });

    await enforceRateLimit(client as never, { type: "ip", ip: "203.0.113.10" }, "auth");

    expect(client.rpc).toHaveBeenCalledWith("enforce_rate_limit", {
      p_scope_type: "ip",
      p_scope_key: "203.0.113.10",
      p_bucket: "auth",
      p_limit: 10,
      p_window_seconds: 60,
    });
  });

  it("allows a request after the database reports the sliding window has reset", async () => {
    const client = createRpcClient({
      data: [{ allowed: true, remaining: 99, retry_after_seconds: 0 }],
      error: null,
    });

    await expect(
      enforceRateLimit(client as never, { type: "org", organizationId: "org-1" }, "api"),
    ).resolves.toMatchObject({ allowed: true });
  });

  it("fails closed when the RPC returns an error or malformed result", async () => {
    const failedClient = createRpcClient({ data: null, error: { message: "permission denied" } });
    const malformedClient = createRpcClient({ data: [], error: null });

    await expect(
      enforceRateLimit(failedClient as never, { type: "org", organizationId: "org-1" }, "api"),
    ).rejects.toThrow("Rate limit check failed");
    await expect(
      enforceRateLimit(malformedClient as never, { type: "org", organizationId: "org-1" }, "api"),
    ).rejects.toThrow("Invalid rate limit RPC response");
  });
});
