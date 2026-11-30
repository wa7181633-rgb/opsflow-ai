import { redirect } from "next/navigation";
import Link from "next/link";
import { signOutAction } from "@/app/actions/auth";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: memberships, error } = await supabase
    .from("organization_members")
    .select("organization_id, role")
    .eq("user_id", user.id)
    .eq("status", "active");

  if (error) throw new Error("Unable to load workspace membership.");
  if (!memberships?.length) redirect("/onboarding");

  const organizationIds = memberships.map((membership) => membership.organization_id);
  const { data: organizations, error: organizationsError } = await supabase
    .from("organizations")
    .select("id, name, slug, country")
    .in("id", organizationIds);

  if (organizationsError) throw new Error("Unable to load organizations.");

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-6 py-8 md:px-10">
      <header className="flex items-center justify-between border-b border-[var(--line)] pb-5">
        <Link href="/" className="text-xl font-bold">OpsFlow <span className="text-[var(--brand)]">AI</span></Link>
        <form action={signOutAction}><button className="rounded-lg border border-[var(--line)] bg-white px-4 py-2 text-sm font-semibold">Sign out</button></form>
      </header>
      <section className="py-10">
        <p className="text-sm font-bold uppercase tracking-wider text-[var(--brand)]">Workspace</p>
        <h1 className="mt-2 text-3xl font-bold">Welcome to OpsFlow AI</h1>
        <p className="mt-2 text-[var(--muted)]">Your secure organization workspace is ready for the audit and CAPA modules.</p>
      </section>
      <section className="grid gap-4 md:grid-cols-2">
        {organizations?.map((organization) => {
          const membership = memberships.find((item) => item.organization_id === organization.id);
          return <article key={organization.id} className="rounded-xl border border-[var(--line)] bg-white p-6">
            <h2 className="text-xl font-bold">{organization.name}</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">{organization.slug} · {organization.country}</p>
            <p className="mt-4 inline-flex rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold capitalize text-blue-800">{membership?.role}</p>
          </article>;
        })}
      </section>
      <p className="mt-10 text-sm text-[var(--muted)]">Audit and CAPA modules are the next implementation milestone.</p>
    </main>
  );
}
