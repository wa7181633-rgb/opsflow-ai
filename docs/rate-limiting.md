# Tenant-aware rate limiting

## Design

OpsFlow uses a PostgreSQL sliding-window event log. Every accepted request inserts one row in `public.rate_limit_events`; a transaction-scoped advisory lock serializes concurrent requests for the same scope and bucket. The database RPC is the authority for allow/deny decisions.

| Scope | Bucket | Starter limit | Window |
|---|---|---:|---:|
| Organization | `api` | 100 requests | 60 seconds |
| Organization | `ai` | 10 requests | 60 seconds |
| Organization | `webhook` | 60 requests | 60 seconds |
| Client IP | `auth` | 10 requests | 60 seconds |

The RPC validates these policies itself. A signed-in client cannot bypass a smaller application setting by calling the RPC with an invented bucket or a higher quota. Future plan-tier quotas must be introduced through server-controlled database policy, not browser parameters.

## Identity and trust boundaries

- Organization scope is derived from `auth.getUser()` plus an active `organization_members` row. A requested organization ID is only a selector and must match the authenticated user's membership.
- The organization RPC independently checks `auth.uid()` against active membership before recording the event.
- IP scope is accepted only by the service-role RPC path. The service-role key is read only in `src/lib/supabase/admin.ts`; it must never be exposed to client bundles.
- `RATE_LIMIT_TRUSTED_IP_HEADER` defaults to `x-real-ip`. Configure it only to a header that the hosting ingress overwrites. Do not use a client-controlled forwarding header on an origin that can be reached directly.
- Limiter errors fail closed. Sign-in/sign-up actions display `rate_limit_unavailable` if the trusted IP or database limiter cannot be used.

## Cleanup

The migration enables `pg_cron` and schedules `public.cleanup_rate_limit_events()` every 10 minutes. Each invocation removes at most 10,000 events older than 24 hours; repeated runs drain larger backlogs without one unbounded delete.

After applying the migration, verify the job in the Supabase SQL editor:

```sql
select jobname, schedule, command, active
from cron.job
where jobname = 'opsflow-rate-limit-events-cleanup';
```

The cleanup function is not executable by `anon`, `authenticated`, or `service_role`; the scheduled database job runs it as the database owner.

## Application integration

- Sign-in and sign-up use the trusted client IP and the `auth` bucket.
- Audit creation and finding creation use the server-derived organization ID and the `api` bucket.
- CAPA create/update/submit/review actions first read the target entity's organization through RLS, independently verify the user's active membership in that organization, and then consume that organization's `api` quota.
- `createRateLimitResponse()` provides the HTTP 429 JSON body and `Retry-After` header for Route Handlers. The current repository has no business API Route Handlers; existing mutations are Next.js Server Actions, whose current UX contract is redirect-based, so those actions redirect with `error=rate_limited` rather than emitting an HTTP 429 response. When a real API Route Handler is added, return `createRateLimitResponse(decision.retryAfterSeconds)` directly.

## Apply and verify

1. Apply `supabase/migrations/202612010006_tenant_aware_rate_limiting.sql` using the Supabase CLI or SQL editor.
2. Set `SUPABASE_SERVICE_ROLE_KEY` in the server environment and confirm it is not prefixed with `NEXT_PUBLIC_`.
3. Confirm the hosting proxy overwrites the configured trusted IP header.
4. Run `npm test`, `npm run typecheck`, `npm run lint`, and `npm run build`.
5. Verify RPC behavior with two active test users in different organizations: each organization should have an independent counter; a non-member must receive a permission error; the 101st `api` request in a 60-second window must be denied with a positive retry delay; after the oldest event expires, the request must be allowed.
6. Verify IP scope using the service-role client and confirm `anon`/user JWTs cannot invoke IP scope.
7. Verify the cron row exists and that expired events are deleted on schedule.

The repository-only unit tests mock the RPC boundary. They do not replace the live Supabase checks above, and the migration/cron job are not considered deployed until those checks are run against the target project.
