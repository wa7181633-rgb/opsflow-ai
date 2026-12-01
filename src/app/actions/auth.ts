"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { resolveIpScope } from "@/lib/rate-limit/identity";
import { enforceRateLimit } from "@/lib/rate-limit/service";
import { logRateLimitExceeded } from "@/lib/rate-limit/http";

const credentialsSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(128),
});

async function checkAuthIpLimit(): Promise<"allowed" | "limited" | "unavailable"> {
  try {
    const requestHeaders = await headers();
    let scope: ReturnType<typeof resolveIpScope>;
    try {
      scope = resolveIpScope(requestHeaders);
    } catch (error) {
      // Local Next.js development may not sit behind an ingress proxy.
      if (process.env.NODE_ENV !== "development") throw error;
      scope = { type: "ip" as const, ip: "127.0.0.1" };
    }
    const decision = await enforceRateLimit(createAdminClient(), scope, "auth");

    if (!decision.allowed) {
      logRateLimitExceeded({
        scopeType: scope.type,
        bucket: "auth",
        retryAfterSeconds: decision.retryAfterSeconds,
      });
      return "limited";
    }
    return "allowed";
  } catch {
    console.error(JSON.stringify({
      event: "rate_limit.unavailable",
      scopeType: "ip",
      bucket: "auth",
      timestamp: new Date().toISOString(),
    }));
    return "unavailable";
  }
}

export async function signInAction(formData: FormData) {
  const parsed = credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) redirect("/login?error=invalid_input");

  const rateLimit = await checkAuthIpLimit();
  if (rateLimit === "limited") redirect("/login?error=rate_limited");
  if (rateLimit === "unavailable") redirect("/login?error=rate_limit_unavailable");

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) redirect("/login?error=invalid_credentials");

  redirect("/dashboard");
}

export async function signUpAction(formData: FormData) {
  const schema = credentialsSchema.extend({
    fullName: z.string().trim().min(2).max(100),
  });
  const parsed = schema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    fullName: formData.get("fullName"),
  });
  if (!parsed.success) redirect("/signup?error=invalid_input");

  const rateLimit = await checkAuthIpLimit();
  if (rateLimit === "limited") redirect("/signup?error=rate_limited");
  if (rateLimit === "unavailable") redirect("/signup?error=rate_limit_unavailable");

  const supabase = await createClient();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.fullName },
      emailRedirectTo: appUrl ? `${appUrl.endsWith("/") ? appUrl.slice(0, -1) : appUrl}/auth/callback` : undefined,
    },
  });

  if (error) redirect("/signup?error=signup_failed");
  if (data.session) redirect("/onboarding");
  redirect("/login?checkEmail=1");
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
