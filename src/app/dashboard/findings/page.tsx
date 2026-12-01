import { redirect } from "next/navigation";
import { createFindingAction } from "@/app/actions/audits";
import { createClient } from "@/lib/supabase/server";

export default async function FindingsPage({ searchParams }: { searchParams: Promise<{ error?: string; created?: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: membership } = await supabase.from("organization_members").select("organization_id").eq("user_id", user.id).eq("status", "active").limit(1).maybeSingle();
  if (!membership) redirect("/onboarding");

  const [{ data: audits }, { data: findings, error }] = await Promise.all([
    supabase.from("audits").select("id,audit_number,title").eq("organization_id", membership.organization_id).order("created_at", { ascending: false }),
    supabase.from("audit_findings").select("id,finding_number,title,severity,status,due_date,department,created_at,audits(title)").eq("organization_id", membership.organization_id).order("created_at", { ascending: false }),
  ]);
  if (error) throw new Error("Unable to load findings.");
  const params = await searchParams;

  return (
    <main className="mx-auto max-w-6xl px-6 py-8">
      <div className="mb-8"><p className="text-sm font-bold uppercase tracking-wider text-[var(--brand)]">Corrective action intake</p><h1 className="mt-2 text-3xl font-bold">Audit findings</h1><p className="mt-2 text-sm text-[var(--muted)]">Record nonconformities and observations against an audit.</p></div>
      {params.created && <p className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">Finding recorded successfully.</p>}
      {params.error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">Finding could not be recorded. Verify the audit and your permissions.</p>}
      <div className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr]">
        <form action={createFindingAction} className="h-fit space-y-4 rounded-xl border border-[var(--line)] bg-white p-5">
          <h2 className="font-bold">Record finding</h2>
          <label className="block text-sm font-medium">Related audit<select required name="auditId" disabled={!audits?.length} className="mt-1 w-full rounded-lg border border-[var(--line)] px-3 py-2"><option value="">Select audit</option>{audits?.map((audit) => <option key={audit.id} value={audit.id}>{audit.audit_number} — {audit.title}</option>)}</select></label>
          <label className="block text-sm font-medium">Finding title<input required name="title" minLength={3} maxLength={200} className="mt-1 w-full rounded-lg border border-[var(--line)] px-3 py-2" /></label>
          <label className="block text-sm font-medium">Description<textarea required name="description" minLength={10} maxLength={5000} rows={4} className="mt-1 w-full rounded-lg border border-[var(--line)] px-3 py-2" /></label>
          <label className="block text-sm font-medium">Severity<select name="severity" className="mt-1 w-full rounded-lg border border-[var(--line)] px-3 py-2"><option value="minor">Minor</option><option value="major">Major</option><option value="critical">Critical</option><option value="observation">Observation</option></select></label>
          <label className="block text-sm font-medium">Department<input name="department" maxLength={120} className="mt-1 w-full rounded-lg border border-[var(--line)] px-3 py-2" /></label>
          <label className="block text-sm font-medium">Due date<input name="dueDate" type="date" className="mt-1 w-full rounded-lg border border-[var(--line)] px-3 py-2" /></label>
          <button disabled={!audits?.length} className="w-full rounded-lg bg-[var(--brand)] px-4 py-3 font-semibold text-white disabled:opacity-50">Save finding</button>
          {!audits?.length && <p className="text-xs text-[var(--muted)]">Create an audit before recording a finding.</p>}
        </form>
        <section className="rounded-xl border border-[var(--line)] bg-white p-5">
          <h2 className="mb-4 font-bold">Findings register</h2>
          {!findings?.length ? <p className="rounded-lg bg-[var(--background)] p-6 text-sm text-[var(--muted)]">No findings recorded yet.</p> : <div className="space-y-3">{findings.map((finding) => <article key={finding.id} className="rounded-lg border border-[var(--line)] p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">{finding.title}</h3><span className="rounded-full bg-amber-50 px-2 py-1 text-xs capitalize text-amber-800">{finding.severity}</span></div><p className="mt-1 text-xs text-[var(--muted)]">{finding.finding_number} · {finding.status.replace("_", " ")} · {finding.department || "No department"} · Due {finding.due_date || "not set"}</p></article>)}</div>}
        </section>
      </div>
    </main>
  );
}
