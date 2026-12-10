# Security posture and admin notifications

## Scope and deployment boundary

This review covers the single Rwanda AI Sales Agency repository and its existing Supabase project. It is a point-in-time review, not a penetration test or a guarantee that the service cannot be compromised.

## Admin notifications added

- New lead submissions.
- Leads awaiting follow-up for at least 24 hours.
- Payment requests submitted for manual verification.
- The admin page refreshes lead and payment data every 60 seconds while open and on window focus.
- The notification panel is admin-only because it is rendered only after the authenticated admin access check succeeds.
- This is an in-dashboard notification centre. It does not claim to deliver browser push, SMS, email, or alerts while the admin is offline.

## Supabase findings reviewed

- `crypto_device_pairing_challenges` and `crypto_device_pairing_rate_limits` have RLS enabled and no client policies. Their table privileges are revoked from `anon`, `authenticated`, and `public`, with server-side `service_role` access only. This is intentional deny-by-default protection, not a missing public access policy.
- The four functions flagged as SECURITY DEFINER and executable by authenticated sessions perform an explicit `auth.uid()` plus `has_role(..., 'admin')` check before their sensitive operation. They are used by current authenticated admin workflows and also perform row locking, validation and audit writes. Do not revoke their authenticated execution or change them to SECURITY INVOKER without first redesigning the server path and verifying equivalent RLS/audit permissions.
- The referral commission creation function requires admin authorization and verified provider evidence fields; it must never be exposed as a public member operation.
- Supabase reports leaked-password protection disabled. Enable it in Supabase Auth password security settings when the project plan permits. Until then, require strong unique passwords, enable MFA for the admin identity where available, and monitor Auth audit logs.
- Supabase security advisor output should be rechecked after each security migration and before production deployment.

## Required production controls

1. Keep all service-role and provider secrets server-side; never place them in browser bundles, public environment variables, logs, or source control.
2. Preserve RLS on every exposed-schema table. Use owner/admin predicates, not authentication-only policies.
3. Keep payment, withdrawal, referral, role, campaign publishing, and account-security mutations server-authorized, audited, idempotent, and confirmation-gated.
4. Apply least-privilege grants to RPCs. A SECURITY DEFINER function must have a fixed safe search_path, an explicit authorization check, input validation, and the smallest possible EXECUTE grant.
5. Configure Supabase Auth CAPTCHA and rate limits; use MFA for admin accounts and review Auth audit logs.
6. Configure hosting security headers, HTTPS, dependency scanning, and alerting. Avoid claiming DDoS/WAF protection unless the deployed provider settings are verified.
7. Test access as anon, ordinary authenticated user, and admin for every sensitive table and RPC.
8. Maintain recoverable backups and test restoration. Free-tier backup and retention limits must be understood before relying on them.

## Limitations

- Dashboard notifications update only while an admin dashboard session is active. Background push delivery requires a separately configured and tested delivery channel.
- Security advisor warnings are not automatically proof of exploitable vulnerabilities; review the function's internal authorization and intended invocation path before changing grants.
- This review does not certify the site as invulnerable and is not a substitute for an external penetration test.
