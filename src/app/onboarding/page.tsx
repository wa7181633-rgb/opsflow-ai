import { redirect } from "next/navigation";
import { createOrganizationAction } from "@/app/actions/organization";
import { createClient } from "@/lib/supabase/server";

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const params = await searchParams;
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-6">
      <p className="text-sm font-bold uppercase tracking-wider text-[var(--brand)]">Workspace setup</p>
      <h1 className="mt-3 text-3xl font-bold">Create your organization</h1>
      <p className="mt-2 text-sm text-[var(--muted)]">Your account will become the first workspace owner.</p>
      {params.error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">Workspace could not be created. Check the name and unique workspace URL.</p>}
      <form action={createOrganizationAction} className="mt-6 space-y-4 rounded-xl border border-[var(--line)] bg-white p-6">
        <label className="block text-sm font-medium">Organization name<input required name="name" minLength={2} maxLength={120} className="mt-1 w-full rounded-lg border border-[var(--line)] px-3 py-2" /></label>
        <label className="block text-sm font-medium">Workspace URL slug<input required name="slug" pattern="[a-z0-9]+(-[a-z0-9]+)*" minLength={2} maxLength={60} placeholder="your-company" className="mt-1 w-full rounded-lg border border-[var(--line)] px-3 py-2" /></label>
        <label className="block text-sm font-medium">Country code<input required name="country" defaultValue="PK" maxLength={2} className="mt-1 w-full rounded-lg border border-[var(--line)] px-3 py-2" /></label>
        <label className="block text-sm font-medium">Timezone<input required name="timezone" defaultValue="Asia/Karachi" className="mt-1 w-full rounded-lg border border-[var(--line)] px-3 py-2" /></label>
        <button className="w-full rounded-lg bg-[var(--brand)] px-4 py-3 font-semibold text-white">Create workspace</button>
      </form>
    </main>
  );
}
