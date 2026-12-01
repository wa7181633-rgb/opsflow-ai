# Supabase database setup

## Before applying
- Confirm this is the OpsFlow AI project: `pvsthphoxqccrcxhfdwv`.
- Use the Supabase SQL Editor while signed in as the project owner.
- Apply migrations in filename order, one file at a time.
- Do not paste any API key, database password, or service-role secret into SQL.
- Apply first to a disposable/test project if one is available.

## Migration order
1. `202611300001_initial_tenant_schema.sql`
2. `202611300002_restrict_capa_direct_updates.sql`
3. `202611300003_auth_and_org_provisioning.sql`
4. `202611300004_lock_membership_and_capa_commands.sql`
5. `202612010001_capa_workflow_commands.sql`
6. `202612010002_restrict_audit_and_finding_updates.sql`
7. `202612010003_member_profile_relation.sql`
8. `202612010004_freeze_submitted_capa_content.sql`
9. `202612010005_harden_security_definer_search_path.sql`

Open each migration file in GitHub, copy its complete SQL content, paste into Supabase SQL Editor, and run. Check the editor reports success before proceeding to the next migration.

## Post-migration checks
1. Open Table Editor and confirm the tables exist: organizations, organization_members, audits, audit_findings, capa_actions, capa_evidence, capa_comments, capa_verifications and activity_logs.
2. Open Authentication → Providers and confirm Email is enabled.
3. In Authentication → URL Configuration, set the Site URL to the deployed app URL when deployment exists. For local development, add `http://localhost:3000/auth/callback` to Redirect URLs.
4. Do not upload customer records until cross-tenant RLS tests pass.

## Important
The repository contains migration source files; they have not been executed against the live Supabase project by this workflow. A successful SQL Editor result is required before app integration can be considered database-tested.
