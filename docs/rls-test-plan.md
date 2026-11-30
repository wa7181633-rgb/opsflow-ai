# RLS adversarial test plan

Run against a disposable local Supabase project with at least two auth users and two organizations. Do not use production customer data.

## Required fixtures
- User A is an active owner of Organization A.
- User B is an active owner of Organization B.
- User C is an assignee in Organization A.
- Create one audit, finding and CAPA per organization.

## Release-blocking assertions
1. User A can read Organization A rows.
2. User A cannot read Organization B audits, findings, CAPA, evidence, comments, verifications or activity.
3. User A cannot insert a finding linked to an audit in Organization B (composite FK and RLS).
4. User C cannot update CAPA status, reviewer, verified_at or closed_at directly.
5. User C can update only permitted CAPA work fields while authorized.
6. A responsible user cannot insert their own verification.
7. A reviewer cannot verify a CAPA unless its status is submitted.
8. A suspended member loses access.
9. A user cannot promote themselves or another user by changing their own membership row.
10. Activity logs cannot be altered by ordinary authenticated users.

## Current gate
Test plan authored; database migration has not yet been applied to a Supabase instance and these tests have not yet been executed. M1 is blocked until executable automated tests demonstrate these assertions.
