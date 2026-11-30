# Delivery milestones

| Milestone | Scope | Gate |
|---|---|---|
| M0 Foundation | Repository, app shell, schema and tenancy policies | Migration review and RLS test plan |
| M1 Identity & tenancy | Supabase Auth, org provisioning, invitations, RBAC | Cross-tenant access tests |
| M2 Audit workflow | Audits, findings, assignment and filters | Unit/integration tests |
| M3 CAPA | Root cause, action plan, evidence, reviewer decision | State-machine and authorization tests |
| M4 Operations | Reminders, dashboard, exports, activity history | Idempotency and delivery tests |
| M5 Pilot hardening | Security, accessibility, backup/restore, monitoring | All release-blocking gates |

A milestone is green only with test output and review evidence. Otherwise it remains in progress or deferred with a reason.
