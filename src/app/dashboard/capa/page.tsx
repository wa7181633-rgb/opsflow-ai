import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createCapaAction, reviewCapaAction, submitCapaAction, updateCapaAction } from "@/app/actions/capa";

export default async function CapaPage({ searchParams }: { searchParams: Promise<{ error?: string; created?: string; saved?: string; submitted?: string; reviewed?: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: membership } = await supabase.from("organization_members")
    .select("organization_id,role").eq("user_id", user.id).eq("status", "active").limit(1).maybeSingle();
  if (!membership) redirect("/onboarding");

  const [{ data: findings }, { data: members }, { data: capas, error }] = await Promise.all([
    supabase.from("audit_findings").select("id,finding_number,title,status").eq("organization_id", membership.organization_id).neq("status", "closed").order("created_at", { ascending: false }),
    supabase.from("organization_members").select("user_id,role,profiles(full_name)").eq("organization_id", membership.organization_id).eq("status", "active"),
    supabase.from("capa_actions").select("id,finding_id,responsible_user_id,reviewer_id,root_cause,correction,corrective_action,preventive_action,target_date,status,created_at,audit_findings(title,finding_number),capa_verifications(decision,verification_notes,verified_at)").eq("organization_id", membership.organization_id).order("created_at", { ascending: false }),
  ]);
  if (error) throw new Error("Unable to load CAPA records.");
  const params = await searchParams;
  const canCreate = ["owner","admin","manager","auditor"].includes(membership.role);
  const canReview = ["owner","admin","manager","reviewer"].includes(membership.role);
  const nameFor = (id: string) => { const profile = members?.find((m) => m.user_id === id)?.profiles; return (Array.isArray(profile) ? profile[0]?.full_name : profile?.full_name) || "Workspace member"; };

  return (
    <main className="mx-auto max-w-6xl px-6 py-8">
      <div className="mb-8"><p className="text-sm font-bold uppercase tracking-wider text-[var(--brand)]">Corrective & preventive action</p><h1 className="mt-2 text-3xl font-bold">CAPA workspace</h1><p className="mt-2 text-sm text-[var(--muted)]">Assign owners, document root causes and route completed actions to an independent reviewer.</p></div>
      {params.error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">Action could not be completed. Check permissions, required fields and workflow status.</p>}
      {(params.created || params.saved || params.submitted || params.reviewed) && <p className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">CAPA workflow updated successfully.</p>}

      {canCreate && <form action={createCapaAction} className="mb-8 grid gap-4 rounded-xl border border-[var(--line)] bg-white p-5 md:grid-cols-2">
        <div className="md:col-span-2"><h2 className="font-bold">Create CAPA assignment</h2><p className="mt-1 text-xs text-[var(--muted)]">Reviewer must be different from the assigned action owner.</p></div>
        <label className="text-sm font-medium">Finding<select required name="findingId" className="mt-1 w-full rounded-lg border border-[var(--line)] px-3 py-2"><option value="">Select finding</option>{findings?.map((f) => <option key={f.id} value={f.id}>{f.finding_number} — {f.title}</option>)}</select></label>
        <label className="text-sm font-medium">Assigned owner<select required name="assigneeId" className="mt-1 w-full rounded-lg border border-[var(--line)] px-3 py-2"><option value="">Select owner</option>{members?.map((m) => <option key={m.user_id} value={m.user_id}>{(Array.isArray(m.profiles) ? m.profiles[0]?.full_name : m.profiles?.full_name) || m.user_id.slice(0,8)} ({m.role})</option>)}</select></label>
        <label className="text-sm font-medium">Independent reviewer<select required name="reviewerId" className="mt-1 w-full rounded-lg border border-[var(--line)] px-3 py-2"><option value="">Select reviewer</option>{members?.filter((m) => ["owner","admin","manager","reviewer"].includes(m.role)).map((m) => <option key={m.user_id} value={m.user_id}>{m.profiles?.[0]?.full_name || m.user_id.slice(0,8)} ({m.role})</option>)}</select></label>
        <label className="text-sm font-medium">Target date<input type="date" name="targetDate" className="mt-1 w-full rounded-lg border border-[var(--line)] px-3 py-2" /></label>
        <button disabled={!findings?.length || !members || members.length < 2} className="rounded-lg bg-[var(--brand)] px-4 py-3 font-semibold text-white disabled:opacity-50 md:col-span-2">Create CAPA</button>
      </form>}

      <section className="space-y-5">
        <h2 className="font-bold">CAPA register ({capas?.length || 0})</h2>
        {!capas?.length && <p className="rounded-xl border border-[var(--line)] bg-white p-8 text-sm text-[var(--muted)]">No CAPA records yet. Record an audit finding and assign its corrective action.</p>}
        {capas?.map((capa) => <article key={capa.id} className="space-y-4 rounded-xl border border-[var(--line)] bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-bold">{capa.audit_findings?.[0]?.finding_number} — {capa.audit_findings?.[0]?.title || "Finding"}</h3><p className="mt-1 text-xs text-[var(--muted)]">Owner: {nameFor(capa.responsible_user_id)} · Reviewer: {nameFor(capa.reviewer_id)} · Target: {capa.target_date || "Not set"}</p></div><span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold capitalize text-blue-800">{capa.status.replaceAll("_"," ")}</span></div>

          {capa.status === "in_progress" || capa.status === "rejected" ? <form action={updateCapaAction} className="grid gap-3 md:grid-cols-2">
            <input type="hidden" name="capaId" value={capa.id}/>
            <label className="text-sm font-medium">Root cause<textarea required minLength={5} name="rootCause" defaultValue={capa.root_cause || ""} rows={3} className="mt-1 w-full rounded-lg border border-[var(--line)] px-3 py-2"/></label>
            <label className="text-sm font-medium">Correction<textarea required minLength={5} name="correction" defaultValue={capa.correction || ""} rows={3} className="mt-1 w-full rounded-lg border border-[var(--line)] px-3 py-2"/></label>
            <label className="text-sm font-medium">Corrective action<textarea required minLength={5} name="correctiveAction" defaultValue={capa.corrective_action || ""} rows={3} className="mt-1 w-full rounded-lg border border-[var(--line)] px-3 py-2"/></label>
            <label className="text-sm font-medium">Preventive action<textarea name="preventiveAction" defaultValue={capa.preventive_action || ""} rows={3} className="mt-1 w-full rounded-lg border border-[var(--line)] px-3 py-2"/></label>
            <button className="rounded-lg border border-[var(--line)] px-4 py-2 text-sm font-semibold md:col-span-2">Save action plan</button>
          </form> : <div className="grid gap-3 text-sm md:grid-cols-2">{[["Root cause",capa.root_cause],["Correction",capa.correction],["Corrective action",capa.corrective_action],["Preventive action",capa.preventive_action]].map(([label,value])=><div key={label} className="rounded-lg bg-[var(--background)] p-3"><p className="text-xs font-semibold text-[var(--muted)]">{label}</p><p className="mt-1 whitespace-pre-wrap">{value || "—"}</p></div>)}</div>}

          {capa.status === "in_progress" || capa.status === "rejected" ? <form action={submitCapaAction}><input type="hidden" name="capaId" value={capa.id}/><button className="rounded-lg bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-white">Submit for review</button></form> : null}
          {capa.status === "submitted" && canReview && capa.reviewer_id === user.id && <form action={reviewCapaAction} className="grid gap-3 md:grid-cols-[1fr_auto_auto]"><input type="hidden" name="capaId" value={capa.id}/><input required minLength={5} maxLength={5000} name="notes" placeholder="Verification notes and effectiveness evidence" className="rounded-lg border border-[var(--line)] px-3 py-2 text-sm"/><button name="decision" value="approved" className="rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white">Approve & close</button><button name="decision" value="rejected" className="rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-700">Reject</button></form>}
        </article>)}
      </section>
    </main>
  );
}
