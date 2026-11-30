import Link from "next/link";
import { signInAction } from "@/app/actions/auth";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; checkEmail?: string }> }) {
  const params = await searchParams;
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
      <Link href="/" className="mb-8 text-xl font-bold">OpsFlow <span className="text-[var(--brand)]">AI</span></Link>
      <h1 className="text-3xl font-bold">Sign in</h1>
      <p className="mt-2 text-sm text-[var(--muted)]">Access your audit and corrective-action workspace.</p>
      {params.checkEmail && <p className="mt-4 rounded-lg bg-blue-50 p-3 text-sm text-blue-800">Check your email to confirm your account, then sign in.</p>}
      {params.error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">Unable to sign in. Check your details and try again.</p>}
      <form action={signInAction} className="mt-6 space-y-4 rounded-xl border border-[var(--line)] bg-white p-5">
        <label className="block text-sm font-medium">Email<input required name="email" type="email" autoComplete="email" className="mt-1 w-full rounded-lg border border-[var(--line)] px-3 py-2" /></label>
        <label className="block text-sm font-medium">Password<input required name="password" type="password" minLength={8} autoComplete="current-password" className="mt-1 w-full rounded-lg border border-[var(--line)] px-3 py-2" /></label>
        <button className="w-full rounded-lg bg-[var(--brand)] px-4 py-3 font-semibold text-white">Sign in</button>
      </form>
      <p className="mt-5 text-sm text-[var(--muted)]">New to OpsFlow? <Link className="font-semibold text-[var(--brand)]" href="/signup">Create an account</Link></p>
    </main>
  );
}
