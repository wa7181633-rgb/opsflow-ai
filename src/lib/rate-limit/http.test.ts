import { describe, expect, it, vi } from "vitest";
import { createRateLimitResponse, logRateLimitExceeded } from "./http";

describe("rate limit HTTP response", () => {
  it("returns HTTP 429 with Retry-After and a stable error code", async () => {
    const response = createRateLimitResponse(37);
    const body = await response.json();

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("37");
    expect(body).toEqual({
      success: false,
      error: {
        code: "RATE_LIMIT_EXCEEDED",
        message: "Too many requests. Please try again later.",
      },
      retryAfter: 37,
    });
  });

  it("emits a structured rate-limit event without exposing the IP or organization key", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    logRateLimitExceeded({ scopeType: "org", bucket: "api", retryAfterSeconds: 37 });

    expect(warn).toHaveBeenCalledOnce();
    const event = JSON.parse(String(warn.mock.calls[0][0]));
    expect(event).toMatchObject({
      event: "rate_limit.exceeded",
      scopeType: "org",
      bucket: "api",
      retryAfterSeconds: 37,
    });
    expect(event).not.toHaveProperty("scopeKey");
    warn.mockRestore();
  });
});
