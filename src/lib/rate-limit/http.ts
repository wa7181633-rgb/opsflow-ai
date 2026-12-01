import type { RateLimitScope } from "./identity";

export function createRateLimitResponse(retryAfterSeconds: number): Response {
  const retryAfter = Math.max(1, Math.ceil(retryAfterSeconds));

  return Response.json(
    {
      success: false,
      error: {
        code: "RATE_LIMIT_EXCEEDED",
        message: "Too many requests. Please try again later.",
      },
      retryAfter,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfter),
        "Cache-Control": "no-store",
      },
    },
  );
}

export function logRateLimitExceeded(input: {
  scopeType: RateLimitScope["type"];
  bucket: string;
  retryAfterSeconds: number;
}): void {
  // Structured console event is intentionally a small shim until the
  // observability milestone connects Pino/Axiom.
  console.warn(JSON.stringify({
    event: "rate_limit.exceeded",
    scopeType: input.scopeType,
    bucket: input.bucket,
    retryAfterSeconds: input.retryAfterSeconds,
    timestamp: new Date().toISOString(),
  }));
}
