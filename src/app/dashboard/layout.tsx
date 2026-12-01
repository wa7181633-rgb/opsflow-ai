import Link from "next/link";
import { signOutAction } from "@/app/actions/auth";

export default function DashboardLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-[var(--line)] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <Link href="/dashboard" className="text-lg font-bold">OpsFlow <span className="text-[var(--brand)]">AI</span></Link>
          <nav className="flex flex-wrap items-center gap-4 text-sm font-medium">
            <Link href="/dashboard">Overview</Link>
            <Link href="/dashboard/audits">Audits</Link>
            <Link href="/dashboard/findings">Findings</Link>
            <Link href="/dashboard/capa">CAPA</Link>
            <form action={signOutAction}><button className="text-[var(--muted)]">Sign out</button></form>
          </nav>
        </div>
      </header>
      {children}
    </div>
  );
}
