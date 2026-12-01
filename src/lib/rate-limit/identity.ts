import { isIP } from "node:net";

export type OrganizationRateLimitScope = {
  type: "org";
  organizationId: string;
};

export type IpRateLimitScope = {
  type: "ip";
  ip: string;
};

export type RateLimitScope = OrganizationRateLimitScope | IpRateLimitScope;

export class RateLimitIdentityError extends Error {
  constructor(
    message: string,
    public readonly status: 401 | 403 | 503,
  ) {
    super(message);
    this.name = "RateLimitIdentityError";
  }
}

type MembershipQueryResult = {
  data: { organization_id: string } | null;
  error: { message: string } | null;
};

type MembershipQuery = {
  eq(column: string, value: string): MembershipQuery;
  limit(count: number): {
    maybeSingle(): PromiseLike<MembershipQueryResult>;
  };
};

export type OrganizationIdentityClient = {
  auth: {
    getUser(): Promise<{
      data: { user: { id: string } | null };
      error: { message: string } | null;
    }>;
  };
  from(table: "organization_members"): {
    select(columns: "organization_id"): MembershipQuery;
  };
};

/**
 * Derives the tenant from the authenticated user's active membership.
 * requestedOrganizationId is only a selector; it is never accepted as proof.
 */
export async function resolveOrganizationScope(
  supabase: OrganizationIdentityClient,
  requestedOrganizationId?: string,
): Promise<OrganizationRateLimitScope> {
  const { data: userData, error: authError } = await supabase.auth.getUser();
  if (authError) {
    throw new RateLimitIdentityError("Unable to verify the current session.", 503);
  }
  if (!userData.user) {
    throw new RateLimitIdentityError("Authentication required.", 401);
  }

  let query = supabase
    .from("organization_members")
    .select("organization_id")
    .eq("user_id", userData.user.id)
    .eq("status", "active");

  if (requestedOrganizationId) {
    query = query.eq("organization_id", requestedOrganizationId);
  }

  const { data: membership, error } = await query.limit(1).maybeSingle();
  if (error) {
    throw new RateLimitIdentityError("Unable to verify organization membership.", 503);
  }
  if (!membership?.organization_id) {
    throw new RateLimitIdentityError("Active organization membership required.", 403);
  }

  return { type: "org", organizationId: membership.organization_id };
}

/**
 * Reads one IP header supplied by the trusted ingress proxy (default: x-real-ip).
 * Configure the header only when the hosting proxy overwrites it; never trust
 * arbitrary client-provided forwarding headers on a directly exposed origin.
 */
export function resolveIpScope(
  headers: Headers,
  trustedHeader = process.env.RATE_LIMIT_TRUSTED_IP_HEADER || "x-real-ip",
): IpRateLimitScope {
  const ip = headers.get(trustedHeader)?.trim();
  if (!ip || isIP(ip) === 0) {
    throw new RateLimitIdentityError("Trusted client IP is unavailable.", 503);
  }
  return { type: "ip", ip };
}
