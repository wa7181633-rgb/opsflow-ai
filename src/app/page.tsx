import Link from "next/link";\n\nconst capabilities = [
  ["Audit findings", "Record findings, severity, ownership and due dates in one place."],
  ["Corrective actions", "Assign root-cause analysis and corrective action plans with clear accountability."],
  ["Evidence & verification", "Collect supporting evidence and route submissions to an independent reviewer."],
  ["Auditable history", "Retain a traceable record of workflow events and closure decisions."],
];

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-6 py-8 md:px-10">
      <header className="flex items-center justify-between border-b border-[var(--line)] pb-5">
        <Link className="text-xl font-bold tracking-tight" href="/">OpsFlow <span className="text-[var(--brand)]">AI</span></Link>
        <Link className="rounded-lg border border-[var(--line)] bg-white px-4 py-2 text-sm font-semibold" href="/login">Sign in</Link>
      </header>

      <section className="grid flex-1 items-center gap-12 py-20 md:grid-cols-[1.2fr_0.8fr]">
        <div>
          <p className="mb-4 text-sm font-bold uppercase tracking-[0.18em] text-[var(--brand)]">Audit & compliance workflow</p>
          <h1 className="max-w-2xl text-5xl font-bold leading-[1.08] tracking-tight md:text-6xl">Turn audit findings into verified action.</h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-[var(--muted)]">
            OpsFlow AI helps growing teams assign corrective actions, collect evidence and verify closure with a clear accountability trail.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link className="rounded-lg bg-[var(--brand)] px-5 py-3 font-semibold text-white" href="/signup">Get started</Link>
            <a className="rounded-lg border border-[var(--line)] bg-white px-5 py-3 font-semibold" href="#workflow">Explore workflow</a>
          </div>
          <p className="mt-4 text-xs text-[var(--muted)]">Early access build · No certification or compliance outcome is guaranteed.</p>
        </div>
        <div id="workflow" className="rounded-2xl border border-[var(--line)] bg-white p-6 shadow-sm">
          <p className="text-sm font-semibold text-[var(--muted)]">THE CLOSURE WORKFLOW</p>
          <ol className="mt-5 space-y-3">
            {["Audit finding recorded", "CAPA owner assigned", "Action and evidence submitted", "Reviewer verifies effectiveness", "Finding closed with history"].map((step, index) => (
              <li key={step} className="flex items-center gap-4 rounded-xl bg-[var(--background)] p-4">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-[var(--brand)]">{index + 1}</span>
                <span className="text-sm font-medium">{step}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="grid gap-4 border-t border-[var(--line)] py-10 sm:grid-cols-2 lg:grid-cols-4">
        {capabilities.map(([title, description]) => (
          <article key={title} className="rounded-xl border border-[var(--line)] bg-white p-5">
            <h2 className="font-bold">{title}</h2>
            <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{description}</p>
          </article>
        ))}
      </section>
      <footer className="border-t border-[var(--line)] py-5 text-xs text-[var(--muted)]">© {new Date().getFullYear()} OpsFlow AI</footer>
    </main>
  );
}
