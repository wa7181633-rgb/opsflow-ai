# Delivery milestones

| Milestone | Scope | Current status | Gate |
|---|---|---|---|
| M0 Foundation | Repository, app shell, schema, tenant policies, architecture and CI workflow | Committed; CI has been triggered; verify latest run before calling green | Green only after CI success and DB migration validation |
| M1 Identity & tenancy | Supabase Auth, profile bootstrap, organization provisioning, membership and protected dashboard | Auth and onboarding code + SQL provisioning functions committed; integration not verified | Cross-tenant access tests and real email-confirmation flow |
| M2 Audit workflow | Audit register, audit creation, finding intake, finding register and validation tests | MVP UI/actions and schema validation tests committed; CI verification pending | Passing CI, migrations applied, two-tenant RLS tests |
| M3 CAPA | Root cause, action plan, evidence, reviewer decision and state machine | Base schema and initial write restrictions committed; workflow commands/UI not started | State-machine and authorization tests |
| M4 Operations | Reminders, dashboard metrics, exports and activity history | Not started | Idempotency and delivery tests |
| M5 Pilot hardening | Security, accessibility, backup/restore and monitoring | Not started | All release-blocking gates |

A milestone is green only with test output and review evidence. Code committed is not the same as code tested or deployed.
