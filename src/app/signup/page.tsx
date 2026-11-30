import Link from "next/link";

export default function SignupPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
      <Link href="/" className="mb-8 text-xl font-bold">OpsFlow <span className="text-[var(--brand)]">AI</span></Link>
      <h1 className="text-3xl font-bold">Create your workspace</h1>
      <p className="mt-2 text-sm text-[var(--muted)]">Workspace registration and email verification will be enabled with Supabase Auth in Milestone 1.</p>
      <div className="mt-6 rounded-xl border border-[var(--line)] bg-white p-5 text-sm">Account creation is not enabled in this foundation build yet.</div>
      <Link href="/login" className="mt-5 text-sm font-semibold text-[var(--brand)]">Already have an account? Sign in</Link>
    </main>
  );
}
