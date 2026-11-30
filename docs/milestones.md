# Delivery milestones

| Milestone | Scope | Current status | Gate |
|---|---|---|---|
| M0 Foundation | Repository, app shell, schema, tenant policies, architecture and CI workflow | Scaffold committed; not locally built or DB-applied | Run build/lint/typecheck; apply migrations in disposable Supabase |
| M1 Identity & tenancy | Supabase Auth, profile bootstrap, organization provisioning, membership and protected dashboard | Auth and onboarding code + SQL provisioning functions committed; integration not verified | Cross-tenant access tests and real email-confirmation flow |
| M2 Audit workflow | Audits, findings, assignment and filters | Not started | Unit/integration tests |
| M3 CAPA | Root cause, action plan, evidence, reviewer decision and state machine | Schema and initial write restrictions committed; workflow commands not started | State-machine and authorization tests |
| M4 Operations | Reminders, dashboard metrics, exports and activity history | Not started | Idempotency and delivery tests |
| M5 Pilot hardening | Security, accessibility, backup/restore and monitoring | Not started | All release-blocking gates |

A milestone is green only with test output and review evidence. Otherwise it remains in progress or deferred with a reason. Code committed is not the same as code tested or deployed.
