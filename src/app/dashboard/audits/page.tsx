import Link from "next/link";
import { createAuditAction } from "@/app/actions/audits";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export default async function AuditsPage({ searchParams }: { searchParams: Promise<{ error?: string; created?: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: membership } = await supabase.from("organization_members").select("organization_id").eq("user_id", user.id).eq("status", "active").limit(1).maybeSingle();
  if (!membership) redirect("/onboarding");
  const { data: audits, error } = await supabase.from("audits").select("id,audit_number,title,audit_type,department,audit_date,status,created_at").eq("organization_id", membership.organization_id).order("created_at", { ascending: false });
  if (error) throw new Error("Unable to load audits.");
  const params = await searchParams;

  return (
    <main className="mx-auto max-w-6xl px-6 py-8">
      <div className="mb-8"><p className="text-sm font-bold uppercase tracking-wider text-[var(--brand)]">Audit management</p><h1 className="mt-2 text-3xl font-bold">Audits</h1><p className="mt-2 text-sm text-[var(--muted)]">Create and track internal, external, supplier and process audits.</p></div>
      {params.created && <p className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">Audit created successfully.</p>}
      {params.error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">Audit could not be created. Check your input and permissions.</p>}
      <div className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr]">
        <form action={createAuditAction} className="h-fit space-y-4 rounded-xl border border-[var(--line)] bg-white p-5">
          <h2 className="font-bold">Create audit</h2>
          <label className="block text-sm font-medium">Title<input required name="title" minLength={3} maxLength={200} className="mt-1 w-full rounded-lg border border-[var(--line)] px-3 py-2" /></label>
          <label className="block text-sm font-medium">Audit type<select name="auditType" className="mt-1 w-full rounded-lg border border-[var(--line)] px-3 py-2"><option value="internal">Internal</option><option value="external">External</option><option value="supplier">Supplier</option><option value="process">Process</option></select></label>
          <label className="block text-sm font-medium">Department<input name="department" maxLength={120} className="mt-1 w-full rounded-lg border border-[var(--line)] px-3 py-2" /></label>
          <label className="block text-sm font-medium">Audit date<input name="auditDate" type="date" className="mt-1 w-full rounded-lg border border-[var(--line)] px-3 py-2" /></label>
          <button className="w-full rounded-lg bg-[var(--brand)] px-4 py-3 font-semibold text-white">Create audit</button>
        </form>
        <section className="rounded-xl border border-[var(--line)] bg-white p-5">
          <div className="mb-4 flex items-center justify-between"><h2 className="font-bold">Audit register</h2><Link href="/dashboard/findings" className="text-sm font-semibold text-[var(--brand)]">View findings →</Link></div>
          {!audits?.length ? <p className="rounded-lg bg-[var(--background)] p-6 text-sm text-[var(--muted)]">No audits yet. Create your first audit to get started.</p> : <div className="space-y-3">{audits.map((audit) => <article key={audit.id} className="rounded-lg border border-[var(--line)] p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">{audit.title}</h3><span className="rounded-full bg-blue-50 px-2 py-1 text-xs capitalize text-blue-800">{audit.status.replace("_", " ")}</span></div><p className="mt-1 text-xs text-[var(--muted)]">{audit.audit_number} · {audit.audit_type} · {audit.department || "No department"} · {audit.audit_date || "Date not set"}</p></article>)}</div>}
        </section>
      </div>
    </main>
  );
}
