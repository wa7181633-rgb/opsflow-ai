export type RateLimitBucket = "api" | "ai" | "webhook" | "auth";

export type RateLimitPolicy = {
  limit: number;
  windowSeconds: number;
};

// Starter defaults. Database RPC independently enforces these exact values;
// plan-specific policy storage can replace this map in a later entitlement phase.
export const RATE_LIMITS: Record<RateLimitBucket, RateLimitPolicy> = {
  api: { limit: 100, windowSeconds: 60 },
  ai: { limit: 10, windowSeconds: 60 },
  webhook: { limit: 60, windowSeconds: 60 },
  auth: { limit: 10, windowSeconds: 60 },
};
