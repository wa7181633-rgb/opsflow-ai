"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { enforceRateLimit } from "@/lib/rate-limit/service";
import { logRateLimitExceeded } from "@/lib/rate-limit/http";
import { createAuditSchema, createFindingSchema } from "@/lib/validation/audit";

async function requireWorkspace() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: membership, error } = await supabase
    .from("organization_members")
    .select("organization_id")
    .eq("user_id", user.id)
    .eq("status", "active")
    .limit(1)
    .maybeSingle();

  if (error || !membership) redirect("/onboarding");
  return { supabase, user, organizationId: membership.organization_id };
}

export async function createAuditAction(formData: FormData) {
  const parsed = createAuditSchema.safeParse({
    title: formData.get("title"),
    auditType: formData.get("auditType"),
    department: formData.get("department") || "",
    auditDate: formData.get("auditDate") || "",
  });
  if (!parsed.success) redirect("/dashboard/audits?error=invalid_input");

  const { supabase, user, organizationId } = await requireWorkspace();
  const rateLimit = await enforceRateLimit(supabase, { type: "org", organizationId }, "api");
  if (!rateLimit.allowed) {
    logRateLimitExceeded({ scopeType: "org", bucket: "api", retryAfterSeconds: rateLimit.retryAfterSeconds });
    redirect("/dashboard/audits?error=rate_limited");
  }
  const auditNumber = `AUD-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${randomUUID().slice(0, 6).toUpperCase()}`;
  const { error } = await supabase.from("audits").insert({
    organization_id: organizationId,
    audit_number: auditNumber,
    title: parsed.data.title,
    audit_type: parsed.data.auditType,
    department: parsed.data.department || null,
    audit_date: parsed.data.auditDate || null,
    created_by: user.id,
  });

  if (error) redirect("/dashboard/audits?error=create_failed");
  redirect("/dashboard/audits?created=1");
}

export async function createFindingAction(formData: FormData) {
  const parsed = createFindingSchema.safeParse({
    auditId: formData.get("auditId"),
    title: formData.get("title"),
    description: formData.get("description"),
    severity: formData.get("severity"),
    department: formData.get("department") || "",
    dueDate: formData.get("dueDate") || "",
  });
  if (!parsed.success) redirect("/dashboard/findings?error=invalid_input");

  const { supabase, user, organizationId } = await requireWorkspace();
  const rateLimit = await enforceRateLimit(supabase, { type: "org", organizationId }, "api");
  if (!rateLimit.allowed) {
    logRateLimitExceeded({ scopeType: "org", bucket: "api", retryAfterSeconds: rateLimit.retryAfterSeconds });
    redirect("/dashboard/findings?error=rate_limited");
  }
  const findingNumber = `FND-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${randomUUID().slice(0, 6).toUpperCase()}`;

  // RLS and the composite FK independently verify the audit belongs to this workspace.
  const { error } = await supabase.from("audit_findings").insert({
    organization_id: organizationId,
    audit_id: parsed.data.auditId,
    finding_number: findingNumber,
    title: parsed.data.title,
    description: parsed.data.description,
    severity: parsed.data.severity,
    department: parsed.data.department || null,
    due_date: parsed.data.dueDate || null,
    created_by: user.id,
  });

  if (error) redirect("/dashboard/findings?error=create_failed");
  redirect("/dashboard/findings?created=1");
}
