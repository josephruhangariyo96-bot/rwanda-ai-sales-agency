# Supabase privileged RPC review — 2026-12-09

## Scope and evidence

Read-only inspection of the connected Supabase project `rwanda-ai-agency` (Postgres 17) on 2026-12-09. The database reports 68 applied migrations through `20261209085726_serialize_public_intake_rate_limits`. This note records observed state and release requirements; it does not change the database.

The Supabase security advisor reports four `SECURITY DEFINER` functions in the exposed `public` schema as executable by `authenticated`:

- `admin_update_crypto_withdrawal(uuid, text, text, text)`
- `admin_update_payment_request(uuid, payment_status, text)`
- `admin_update_referral_commission(uuid, text, text)`
- `create_verified_referral_commission(uuid, text, text, numeric, numeric, text, text)`

The inspected ACLs show `EXECUTE` granted to `authenticated` and `postgres`. All four definitions pin `search_path` to the empty string. The first three derive the actor from `auth.uid()` and check `public.has_role(..., 'admin')` before performing their status changes. The referral-commission creation function also checks the current authenticated actor's admin role.

## Findings and interpretation

### P1 — Resolve exposed SECURITY DEFINER RPC surface

The advisor warning is real: authenticated clients can call these RPC endpoints. The inspected function bodies contain admin-role checks, so the warning alone does not prove that a non-admin can mutate data. However, a client-callable privileged function in `public` has a larger attack surface and needs explicit allow/deny tests.

Before changing grants, trace every application caller and decide whether each operation should remain an authenticated admin RPC or move behind a server-only endpoint. Do not revoke grants blindly: that could break the existing admin workflow. If retained, keep actor identity derived from `auth.uid()`, keep the role check inside the function, pin `search_path`, and add pgTAP tests proving anon and ordinary authenticated users are denied while the intended admin can perform only allowed transitions.

### P1 — Referral commission evidence must be independently verified

`create_verified_referral_commission` validates positive amounts, commission rate bounds, provider/event string lengths, an HTTPS evidence URL, and referral attribution. It creates a pending commission and audit event. The function does not itself contact or cryptographically verify the named provider event, nor does it establish that the supplied evidence URL proves a real settled payment.

Treat its `p_gross_verified_amount`, provider event ID, asset and evidence URL as trusted only when supplied by a server-side verification path. Never expose this function as a public member action or let a member's screenshot/reference trigger a commission. Add provider-specific verification, supported-asset allowlisting, duplicate-event/idempotency checks and forged-actor tests before any automated commission approval or payout.

### P2 — Leaked-password protection

The Supabase security advisor reports leaked-password protection disabled. The project owner previously encountered a plan limitation when attempting to enable it. Recheck current plan availability in the dashboard; if unavailable, retain strong password policy, email verification, rate limiting and MFA for administrators as compensating controls. Do not claim this advisor warning is resolved until the dashboard confirms it.

## Application call-site trace

The repository call-site review on 2026-12-09 found the following server functions:

- `admin_update_payment_request` is called by `setPaymentStatus` in `src/lib/admin.functions.ts`. The TanStack server function requires Supabase auth and calls `assertAdmin` before the RPC. The database function must retain its own `auth.uid()` and admin-role check; the server check is not a substitute for database authorization.
- `admin_update_crypto_withdrawal` is called by `updateCryptoWithdrawal` in `src/lib/crypto-admin.functions.ts`. The server function requires auth and checks admin before calling the RPC. The UI/server validation requires a transaction hash for a `paid` status, but the hash is not independently checked against a chain explorer or provider. The database function records the supplied reference; it does not itself prove settlement.
- `admin_update_referral_commission` is called by `updateReferralCommission` in `src/lib/crypto-admin.functions.ts`. The server function requires auth and checks admin. A non-empty payout reference is required by the server and database before the `paid` state, but neither layer independently verifies that the transfer occurred.
- `create_verified_referral_commission` is called by `createVerifiedReferralCommission` in `src/lib/crypto-admin.functions.ts`. The server function requires auth and checks admin. Its schema validates shape and bounds, but it does not fetch provider data or verify a settled event before passing the values to the RPC.

These call sites confirm the intended use is admin-only through server functions, while the database ACL still permits any authenticated user to invoke the RPC directly. Therefore the in-function admin guard is essential. The current design must not be described as automatic payment or provider verification. Before automated commission creation or recording withdrawals as paid, add a trusted server-side provider/explorer check, asset/network allowlisting, event/transaction idempotency and tests for forged references. Keep manual admin review clearly labelled until those controls exist.

### P1 — Live function security mode differs from checked-in migration source

A follow-up read-only catalog query against the live project on 2026-12-09 confirmed all four functions currently have `prosecdef = true` (SECURITY DEFINER), `search_path = ''`, `EXECUTE` for `authenticated`, and no `EXECUTE` for `anon`. The live definitions include actor checks using `auth.uid()` and `public.has_role(..., 'admin')`.

However, the checked-in source migration files currently define two of the same functions as SECURITY INVOKER:

- `create_verified_referral_commission` in `20261206113729_secure_create_verified_referral_commission.sql` is SECURITY INVOKER in the repository, but SECURITY DEFINER in the live database.
- `admin_update_referral_commission` in `20261206160000_add_audited_referral_commission_review.sql` is SECURITY INVOKER in the repository, but SECURITY DEFINER in the live database.

This is a concrete source-to-production drift finding, not a reason to alter the live functions immediately. Preserve the observed live definitions, locate the exact applied production migration sources/versions, and reconcile the repository before any DDL or grant changes. Do not replay either migration or replace the live function definitions from the current main branch until the intended security mode, table privileges, and RLS behavior have been tested in a disposable project. This discrepancy strengthens the requirement to reconcile migration history before any schema/security change.

## Release gates

1. Trace all four RPC call sites and document which are browser-facing versus server-only.
2. Add pgTAP allow/deny tests for anon, ordinary users, and admin users; include invalid status transitions, forged IDs, duplicate provider events and concurrent requests.
3. For commission creation, move provider verification and asset validation to a trusted server boundary before the privileged RPC.
4. Review every function's grants and schema exposure; keep only the minimum required `EXECUTE` privileges. If an RPC remains in `public`, document why its client exposure is intentional.
5. Run database tests and Supabase security advisors after any proposed change.
6. Reconcile repository migrations with the live 68-version history before creating or applying any new migration.

## Safety boundary

This review is documentation only. No grants, functions, tables, user roles, payment statuses, commissions, balances, secrets, migrations or production settings were changed. No payment was verified and no payout was made.
