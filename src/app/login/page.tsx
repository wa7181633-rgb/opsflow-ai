import Link from "next/link";

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
      <Link href="/" className="mb-8 text-xl font-bold">OpsFlow <span className="text-[var(--brand)]">AI</span></Link>
      <h1 className="text-3xl font-bold">Sign in</h1>
      <p className="mt-2 text-sm text-[var(--muted)]">Authentication UI is scaffolded; Supabase Auth integration is scheduled for Milestone 1.</p>
      <div className="mt-6 rounded-xl border border-[var(--line)] bg-white p-5 text-sm">Sign-in is not enabled in this build yet.</div>
    </main>
  );
}
