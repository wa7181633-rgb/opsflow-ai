# ADR 0001: MVP application stack

- Status: Accepted for MVP
- Date: 2026-11-30

## Decision
Use Next.js App Router with TypeScript, Supabase Auth, PostgreSQL RLS and private Supabase Storage.

## Context
The first release is a narrow audit finding and CAPA workflow for SMEs. The budget is close to zero and the team is founder-led.

## Consequences
- One deployable web application reduces operational overhead.
- PostgreSQL RLS is the tenant isolation boundary.
- Background worker and separate API service are deferred until actual throughput or integration requirements justify them.
- Supabase and Vercel free-tier quotas, backup guarantees, data regions and commercial terms must be verified before production use.
