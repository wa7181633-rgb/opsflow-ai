# Architecture

## Initial deployment topology
Browser → Next.js App Router (server components/actions and route handlers) → Supabase Auth + PostgreSQL (RLS) + private object storage.

A separate API service and queue worker are intentionally deferred until workload or integration requirements justify their operational cost.

## Tenancy model
Shared PostgreSQL database with organization-scoped rows and RLS. Every tenant-owned record includes an organization ID. Access is derived from authenticated membership using database policies and security-definer helper functions with a fixed search path. Composite foreign keys prevent records from referencing another tenant's parent rows.

## Control-plane operations
Organization provisioning, invitations, suspension, export and deletion will be server-authorized workflows. Service-role credentials remain server-only and must never be used as a substitute for user authorization.

## CAPA state machine
Draft → In Progress → Submitted → (Rejected → In Progress) or (Approved → Closed).
Only a reviewer distinct from the submitter may approve. Reopening a closed finding requires a privileged role and a reason. State transitions will be enforced in server-side commands and audited atomically.

## Reliability decisions
Use UTC in storage; render with organization timezone. Mutating commands and scheduled notifications must be idempotent. Migrations use expand/contract where existing production data is present. No production workload exists yet.
