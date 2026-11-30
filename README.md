# OpsFlow AI

AI-powered workflow, audit and compliance automation for SMEs.

**MVP workflow:** Audit finding → CAPA assignment → corrective action → evidence → verification → closure.

## Status
Milestone 0 / foundation scaffold. This repository contains the initial application shell, architecture decisions, and a tenant-isolated PostgreSQL migration. It is not yet deployed or production-ready.

## Stack
- Next.js App Router + TypeScript
- Supabase Auth, PostgreSQL and private Storage
- PostgreSQL Row Level Security (RLS)
- Zod validation
- Vitest and Playwright (test harness to be added in the next milestone)

## Local setup
1. Install Node.js 20. Install dependencies: `npm install`.
2. Copy `.env.example` to `.env.local` and set the Supabase project URL and anon key.
3. Apply migrations in `supabase/migrations` using the Supabase CLI or SQL editor.
4. Run `npm run dev`.

## Environment
Only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are needed by the initial browser/server client. Never expose a Supabase service-role key in browser code.

## Engineering rules
- Every tenant-owned row carries `organization_id`.
- RLS is enabled on every tenant-owned table; policies derive access from authenticated membership, not a browser-supplied tenant ID.
- Cross-tenant relationships are constrained with composite foreign keys.
- CAPA state changes must be performed by server-side commands in later milestones; clients must not directly set verification/closure fields.
- Activity history is append-only for normal application roles.
- Never store secrets or real customer data in Git.

## Product scope (MVP)
Organizations and team membership, audits/findings, CAPA actions, private evidence, reviewer verification, reminders, dashboard and CSV export.

Deferred: AI compliance decisions, WhatsApp, ERP integrations, full SOP document control, native mobile apps and complex workflow designer.

## Security and readiness
See [Security](docs/security.md), [Architecture](docs/architecture.md), and [Milestones](docs/milestones.md). A repository scaffold is not evidence of a deployed or production-ready service. RLS policies require automated adversarial tests before pilot use.

## License
All rights reserved unless a license is added by the repository owner.
