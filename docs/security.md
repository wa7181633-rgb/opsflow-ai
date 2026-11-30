# Security baseline

- Tenant-owned tables use PostgreSQL RLS.
- Policies resolve organization membership from auth.uid(); clients cannot grant themselves membership by supplying an organization ID.
- Composite tenant foreign keys prevent cross-organization parent/child references.
- Private evidence storage; access must be checked against membership and record scope.
- No service-role key in client bundles or committed environment files.
- Role changes, invitations, verification and closure require server-side authorization.
- Activity events are append-only for normal application roles.
- Validate all untrusted input at the server boundary; apply upload size/type limits and malware scanning before pilot use.
- Rate-limit authentication, invitation and write endpoints.
- Review OWASP ASVS and run dependency/security scans before a customer pilot.

## Deferred checks
Automated RLS adversarial tests, upload scanning, SBOM, secret scanning, SAST/DAST, backup restore drill and production alerting are not yet implemented or evidenced. Do not onboard real customer data until these gates pass.
