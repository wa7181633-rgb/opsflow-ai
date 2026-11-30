import Link from "next/link";
import { signUpAction } from "@/app/actions/auth";

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const params = await searchParams;
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
      <Link href="/" className="mb-8 text-xl font-bold">OpsFlow <span className="text-[var(--brand)]">AI</span></Link>
      <h1 className="text-3xl font-bold">Create your account</h1>
      <p className="mt-2 text-sm text-[var(--muted)]">Start by creating your secure account. You will set up your workspace next.</p>
      {params.error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">We could not create your account. Check the details or try another email.</p>}
      <form action={signUpAction} className="mt-6 space-y-4 rounded-xl border border-[var(--line)] bg-white p-5">
        <label className="block text-sm font-medium">Full name<input required name="fullName" minLength={2} maxLength={100} autoComplete="name" className="mt-1 w-full rounded-lg border border-[var(--line)] px-3 py-2" /></label>
        <label className="block text-sm font-medium">Work email<input required name="email" type="email" autoComplete="email" className="mt-1 w-full rounded-lg border border-[var(--line)] px-3 py-2" /></label>
        <label className="block text-sm font-medium">Password<input required name="password" type="password" minLength={8} maxLength={128} autoComplete="new-password" className="mt-1 w-full rounded-lg border border-[var(--line)] px-3 py-2" /></label>
        <button className="w-full rounded-lg bg-[var(--brand)] px-4 py-3 font-semibold text-white">Create account</button>
      </form>
      <p className="mt-5 text-sm text-[var(--muted)]">Already registered? <Link className="font-semibold text-[var(--brand)]" href="/login">Sign in</Link></p>
    </main>
  );
}
