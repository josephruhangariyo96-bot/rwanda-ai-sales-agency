# Supabase migration reconciliation audit — 2026-12-21

## Scope

Read-only inventory of the production Supabase project `rwanda-ai-agency`
(project ref: `aqyeyeernsybazldhuaj`) against the `main` branch of
`josephruhangariyo96-bot/rwanda-ai-sales-agency`.

This report does **not** change the production database, migration history,
GitHub `main`, Vercel deployment, or member/payment data.

## Snapshot

- Supabase project status: `ACTIVE_HEALTHY`
- Supabase database engine: PostgreSQL 17
- Supabase migration records: **142**
- GitHub `supabase/migrations/*.sql` files: **151**
- `supabase/config.toml` project_id matches the production project ref.
- The project currently has many public tables with RLS enabled; this inventory
  is not a full RLS policy/security audit.

## Findings

1. The counts differ by nine, but the difference cannot safely be treated as
   nine unapplied migrations.
2. Several migration files share the same logical migration name but have
   different timestamps. The duplicate logical-name families include:
   - `audit_only_crypto_admin_mutations`
   - `revoke_withdrawal_delete_grant`
   - `make_crypto_audit_log_rpc_only`
   - `atomic_admin_payment_verification`
   - `index_remaining_foreign_keys`
   - `unified_member_wallet_ledger`
   - `wallet_idempotency_and_balance_read_hardening`
   - `ai_market_seller_foundation`
3. Several production migration records use a version different from the
   timestamp currently present in the matching GitHub filename. A few recorded
   migration names also include an embedded timestamp. A filename-only
   comparison therefore creates false positives.
4. There are candidate historical files in the repository that do not have an
   exact logical-name match in the production migration list, and vice versa.
   They must be checked against their SQL bodies and the live schema before
   any migration-history repair is considered.

## Safety decision

**Do not** run `db push`, replay migrations, delete migration files, edit
`supabase_migrations.schema_migrations`, or use migration repair commands yet.
Those actions could replay DDL or make the migration ledger inaccurate.

No production SQL was applied during this audit.

## Required reconciliation steps

1. Retrieve and review the SQL body of each ambiguous/duplicate migration file.
2. Inspect the live PostgreSQL schema (tables, columns, indexes, constraints,
   functions, triggers, grants, and RLS policies) read-only.
3. Map each production migration record to the exact historical SQL file or
   document it as an intentional renamed/replaced migration.
4. Identify genuinely unapplied changes separately from already-applied
   changes whose filenames or timestamps were later altered.
5. Add only safe, additive correction migrations after review and tests.
6. Only after reconciliation, configure the GitHub/Supabase deployment
   integration and verify the Vercel production environment.

## Deployment constraints

- Keep `main` as the production source branch.
- Keep Crypto Harvest Hub inside the existing Rwanda AI Sales Agency site.
- Do not create a separate Crypto Harvest Hub deployment.
- Preserve current production data and existing wallet/payment safety controls.
- Prefer the existing free-tier setup; do not create a paid Supabase branch or
  incur new compute charges without explicit cost approval.

## Additional production verification — 2026-12-21

### Live schema and permission checks

Read-only PostgreSQL inventory returned:

- Public tables: **62**
- Public tables with RLS enabled: **62**
- RLS policies: **108**
- Public functions: **68**
- Non-internal triggers: **9**
- Indexes: **214**
- Constraints: **421**

The exact live privilege checks passed:

- `service_role` can SELECT `crypto_opportunity_source_checks`.
- `service_role` can SELECT and INSERT `daily_morning_editions`.
- `anon` and `authenticated` can read only published Daily Morning editions through the existing RLS policy.

These grants are already present in production; no additional grant was applied in this audit.

### Current operational data (counts only)

- Auth users: **1**; admin role rows: **1**; member role rows: **0**.
- Crypto opportunities: **5**; source-check observations: **14**.
- Registered mining devices: **0**; mining contracts: **0**; mining contract payments: **0**.
- Verified mining profit settlements: **0**; member mining withdrawal requests: **0**.
- Owner mining devices and payout records: **0**.
- Marketplace sellers, products, payments and revenue rows: **0**.
- Wallet deposits and withdrawals: **0**.
- Daily Morning editions: **0**.
- AI generation history rows: **0**; the separate Crypto AI generation run table contains 6 completed and 9 partial runs.

These figures mean the database structures exist, but there is not yet evidence of active members, paid marketplace sales, real mining hardware/provider settlements, or realized platform revenue. Do not display simulated earnings or mining rewards as cash.

### Runtime and Vercel project observations

- The main `rwanda-ai-sales-agency` Vercel production deployment for commit
  `f60e4206950ba5b038c989e2c59f1877b0a97742` is `READY`.
- The latest one-hour runtime error scan for the main project returned no errors.
- Earlier permission errors were associated with a previous deployment; current database privilege checks confirm the required service-role grants now exist.
- The user subsequently deleted the duplicate Vercel project named `crypto-harvest-hub`; a fresh Vercel project lookup returned `404 Project not found`. The Crypto Harvest Hub route remains part of the main site's source tree. Production route behavior still requires a real browser/mobile test.
- The main site's production domains are attached to the main project and verified.

### Remaining release blockers

1. Finish SQL-body and schema-level migration reconciliation before any production migration sync.
2. Complete real Android Chrome member/admin sign-in and protected-route tests for PR #547 before merging.
3. Review and test the independent owner payout review and mining commission settlement proposals (#546 and #532) in isolated test data before any production activation.
4. Verify actual F2Pool, ViaBTC and AntPool credentials/connectivity and real provider payout evidence; configured environment-variable names alone do not prove an active connection.
5. Verify marketplace checkout and settlement using controlled test payments; production currently has no seller/payment/revenue records.

## Current status

Read-only inventory and privilege checks complete. SQL-body and historical migration mapping remain pending. The duplicate Vercel project was deleted by the user; keep the in-site module in the main project. Production migration history and user/payment data are intentionally unchanged.


## Follow-up production read-only snapshot — 2026-12-28

A fresh connector read on 2026-12-28 returned:

- Supabase project status: `ACTIVE_HEALTHY`; PostgreSQL 17.
- Production migration ledger: **154** records.
- Main-branch migration directory: **167** SQL files.
- The raw version strings differ because repository filenames and ledger versions use different timestamp/name conventions. A filename/version-only diff is not a valid list of unapplied migrations. The SQL-body mapping and live-schema reconciliation remain required; do not run migration repair or `db push`.
- Public tables returned by the current inventory all have RLS enabled. This does not establish that every policy is correct or that every route has been tested.
- Supabase health advisors returned **zero health lints**.
- Security advisor returned:
  - **7 INFO** `rls_enabled_no_policy` findings. The current table comments identify several as server-only stores (for example, device pairing challenges); confirm service-role-only access and grants rather than adding client policies blindly.
  - **5 WARN** `anon_security_definer_function_executable` findings.
  - **36 WARN** `authenticated_security_definer_function_executable` findings. These need function-by-function review of authorization guards and intended client use; blanket revocation could break legitimate workflows.
  - **1 WARN** for leaked-password protection. This setting remains unchanged in accordance with the owner's prior instruction.
- Current production Vercel deployment remains `READY` on main commit `3a76e34`; the latest 24-hour runtime-error query returned no runtime errors. This is not an end-to-end browser, payment, or mobile-network test.
- A separate Vercel runtime-error query without the explicit team scope returned HTTP 403; the scoped query succeeded. No access settings were changed.

### Provider model clarification

The current approved candidate list is **BitFuFu, Bitdeer, NiceHash, and Mining Rig Rentals**, with each member owning their own provider account and contract. These are candidates only: no live integration or verified provider payout is established by this audit. Older references in the 2026-12-21 snapshot to ViaBTC, F2Pool, and AntPool are historical and superseded.

### Safety decision remains unchanged

This follow-up was read-only. No production migrations, schema, RLS policies, grants, auth settings, secrets, user roles, balances, rewards, payments, withdrawals, or deployments were modified. The audit PR remains unmerged.
