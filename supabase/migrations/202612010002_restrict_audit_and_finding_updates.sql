-- Protect tenant identity and workflow status from direct client updates.
revoke update on table public.audits from authenticated;
grant update (title, audit_type, department, audit_date, auditor_id)
on table public.audits to authenticated;

revoke update on table public.audit_findings from authenticated;
grant update (title, description, severity, department, assigned_to, due_date)
on table public.audit_findings to authenticated;

-- Finding status and audit lifecycle changes are reserved for trusted workflow commands.
