import { RATE_LIMITS, type RateLimitBucket } from "./config";
import type { RateLimitScope } from "./identity";

export type RateLimitDecision = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

type RateLimitRpcRow = {
  allowed: boolean;
  remaining: number;
  retry_after_seconds: number;
};

type RateLimitRpcClient = {
  rpc(
    functionName: "enforce_rate_limit",
    args: {
      p_scope_type: "org" | "ip";
      p_scope_key: string;
      p_bucket: RateLimitBucket;
      p_limit: number;
      p_window_seconds: number;
    },
  ): PromiseLike<{
    data: RateLimitRpcRow[] | null;
    error: { message: string } | null;
  }>;
};

export async function enforceRateLimit(
  client: RateLimitRpcClient,
  scope: RateLimitScope,
  bucket: RateLimitBucket,
): Promise<RateLimitDecision> {
  if ((scope.type === "org" && bucket === "auth") || (scope.type === "ip" && bucket !== "auth")) {
    throw new Error("Rate limit bucket is not valid for this scope.");
  }

  const policy = RATE_LIMITS[bucket];
  const scopeKey = scope.type === "org" ? scope.organizationId : scope.ip;

  const { data, error } = await client.rpc("enforce_rate_limit", {
    p_scope_type: scope.type,
    p_scope_key: scopeKey,
    p_bucket: bucket,
    p_limit: policy.limit,
    p_window_seconds: policy.windowSeconds,
  });

  if (error) {
    // Fail closed: an unavailable limiter must not silently disable protection.
    throw new Error("Rate limit check failed.", { cause: error });
  }

  const result = Array.isArray(data) ? data[0] : undefined;
  if (
    !result ||
    typeof result.allowed !== "boolean" ||
    !Number.isInteger(result.remaining) ||
    !Number.isInteger(result.retry_after_seconds)
  ) {
    throw new Error("Invalid rate limit RPC response.");
  }

  return {
    allowed: result.allowed,
    remaining: result.remaining,
    retryAfterSeconds: result.retry_after_seconds,
  };
}
