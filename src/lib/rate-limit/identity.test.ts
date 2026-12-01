import { describe, expect, it, vi } from "vitest";
import { resolveIpScope, resolveOrganizationScope, RateLimitIdentityError } from "./identity";

function createSupabaseMock(options: {
  userId?: string | null;
  membership?: { organization_id: string } | null;
}) {
  const query = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({
      data: options.membership ?? null,
      error: null,
    }),
  };
  return {
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: options.userId ? { id: options.userId } : null },
        error: null,
      }),
    },
    from: vi.fn().mockReturnValue(query),
    query,
  };
}

describe("resolveOrganizationScope", () => {
  it("resolves an organization only after verifying active membership", async () => {
    const supabase = createSupabaseMock({
      userId: "user-1",
      membership: { organization_id: "org-verified" },
    });

    await expect(
      resolveOrganizationScope(supabase as never, "org-verified"),
    ).resolves.toEqual({ type: "org", organizationId: "org-verified" });
    expect(supabase.query.eq).toHaveBeenCalledWith("user_id", "user-1");
    expect(supabase.query.eq).toHaveBeenCalledWith("status", "active");
    expect(supabase.query.eq).toHaveBeenCalledWith("organization_id", "org-verified");
  });

  it("rejects a forged organization ID not belonging to the user", async () => {
    const supabase = createSupabaseMock({
      userId: "user-1",
      membership: null,
    });

    await expect(
      resolveOrganizationScope(supabase as never, "forged-org"),
    ).rejects.toMatchObject<Partial<RateLimitIdentityError>>({ status: 403 });
  });

  it("rejects unauthenticated organization scope resolution", async () => {
    const supabase = createSupabaseMock({ userId: null });

    await expect(resolveOrganizationScope(supabase as never)).rejects.toMatchObject({
      status: 401,
    });
  });
});


describe("resolveIpScope", () => {
  it("uses the configured trusted ingress header", () => {
    expect(resolveIpScope(new Headers({ "x-real-ip": "203.0.113.10" }))).toEqual({
      type: "ip",
      ip: "203.0.113.10",
    });
  });

  it("rejects missing or invalid trusted IP values", () => {
    expect(() => resolveIpScope(new Headers())).toThrow(RateLimitIdentityError);
    expect(() => resolveIpScope(new Headers({ "x-real-ip": "not-an-ip" }))).toThrow(
      RateLimitIdentityError,
    );
  });
});
