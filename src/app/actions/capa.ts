"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { enforceRateLimit } from "@/lib/rate-limit/service";
import { resolveOrganizationScope, type OrganizationIdentityClient } from "@/lib/rate-limit/identity";
import { logRateLimitExceeded } from "@/lib/rate-limit/http";
import { createCapaSchema, reviewCapaSchema, updateCapaSchema } from "@/lib/validation/capa";

async function requireUser() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return { supabase, user };
}

async function enforceEntityApiLimit(
  supabase: Awaited<ReturnType<typeof createClient>>,
  table: "audit_findings" | "capa_actions",
  entityId: string,
) {
  let organizationId: string | null = null;

  if (table === "audit_findings") {
    const { data, error } = await supabase
      .from("audit_findings")
      .select("organization_id")
      .eq("id", entityId)
      .maybeSingle();
    if (error) redirect("/dashboard/capa?error=not_found");
    organizationId = data?.organization_id ?? null;
  } else {
    const { data, error } = await supabase
      .from("capa_actions")
      .select("organization_id")
      .eq("id", entityId)
      .maybeSingle();
    if (error) redirect("/dashboard/capa?error=not_found");
    organizationId = data?.organization_id ?? null;
  }

  if (!organizationId) redirect("/dashboard/capa?error=not_found");

  // The entity's tenant is read through RLS, then membership is independently
  // verified. No organization identifier from FormData is trusted.
  const scope = await resolveOrganizationScope(
    supabase as unknown as OrganizationIdentityClient,
    organizationId,
  );
  const decision = await enforceRateLimit(supabase, scope, "api");

  if (!decision.allowed) {
    logRateLimitExceeded({
      scopeType: "org",
      bucket: "api",
      retryAfterSeconds: decision.retryAfterSeconds,
    });
    redirect("/dashboard/capa?error=rate_limited");
  }
}

export async function createCapaAction(formData: FormData) {
  const parsed = createCapaSchema.safeParse({
    findingId: formData.get("findingId"),
    assigneeId: formData.get("assigneeId"),
    reviewerId: formData.get("reviewerId"),
    targetDate: formData.get("targetDate") || "",
  });
  if (!parsed.success) redirect("/dashboard/capa?error=invalid_input");

  const { supabase } = await requireUser();
  await enforceEntityApiLimit(supabase, "audit_findings", parsed.data.findingId);
  const { error } = await supabase.rpc("create_capa_for_finding", {
    target_finding_id: parsed.data.findingId,
    assigned_user_id: parsed.data.assigneeId,
    reviewer_user_id: parsed.data.reviewerId,
    action_target_date: parsed.data.targetDate || null,
  });
  if (error) redirect("/dashboard/capa?error=create_failed");
  redirect("/dashboard/capa?created=1");
}

export async function updateCapaAction(formData: FormData) {
  const parsed = updateCapaSchema.safeParse({
    capaId: formData.get("capaId"),
    rootCause: formData.get("rootCause"),
    correction: formData.get("correction"),
    correctiveAction: formData.get("correctiveAction"),
    preventiveAction: formData.get("preventiveAction") || "",
  });
  if (!parsed.success) redirect("/dashboard/capa?error=invalid_input");

  const { supabase } = await requireUser();
  await enforceEntityApiLimit(supabase, "capa_actions", parsed.data.capaId);
  const { error } = await supabase.from("capa_actions").update({
    root_cause: parsed.data.rootCause,
    correction: parsed.data.correction,
    corrective_action: parsed.data.correctiveAction,
    preventive_action: parsed.data.preventiveAction || null,
  }).eq("id", parsed.data.capaId);
  if (error) redirect("/dashboard/capa?error=update_failed");
  redirect("/dashboard/capa?saved=1");
}

export async function submitCapaAction(formData: FormData) {
  const capaId = String(formData.get("capaId") || "");
  if (!/^[0-9a-f-]{36}$/i.test(capaId)) redirect("/dashboard/capa?error=invalid_input");
  const { supabase } = await requireUser();
  await enforceEntityApiLimit(supabase, "capa_actions", capaId);
  const { error } = await supabase.rpc("submit_capa_action", { target_capa_id: capaId });
  if (error) redirect("/dashboard/capa?error=submit_failed");
  redirect("/dashboard/capa?submitted=1");
}

export async function reviewCapaAction(formData: FormData) {
  const parsed = reviewCapaSchema.safeParse({
    capaId: formData.get("capaId"),
    decision: formData.get("decision"),
    notes: formData.get("notes"),
  });
  if (!parsed.success) redirect("/dashboard/capa?error=invalid_input");
  const { supabase } = await requireUser();
  await enforceEntityApiLimit(supabase, "capa_actions", parsed.data.capaId);
  const { error } = await supabase.rpc("review_capa_action", {
    target_capa_id: parsed.data.capaId,
    review_decision: parsed.data.decision,
    review_notes: parsed.data.notes,
  });
  if (error) redirect("/dashboard/capa?error=review_failed");
  redirect("/dashboard/capa?reviewed=1");
}
