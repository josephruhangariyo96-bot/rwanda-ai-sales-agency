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
- The raw version strings differ because repository filenames and ledger versions use different timestamp/name conventions. A filename/version-only diff is not a valid list of unapplied migrations. SQL-body mapping and live-schema reconciliation remain required; do not run migration repair or `db push`.
- Public tables returned by the current inventory all have RLS enabled. This does not establish that every policy is correct or that every route has been tested.
- Supabase health advisors returned **zero health lints**.
- Security advisor returned:
  - **7 INFO** `rls_enabled_no_policy` findings. Several affected tables are documented as server-only stores (for example, device pairing challenges); confirm service-role-only access and grants rather than adding client policies blindly.
  - **5 WARN** `anon_security_definer_function_executable` findings.
  - **36 WARN** `authenticated_security_definer_function_executable` findings. Review each function's authorization guards and intended client use; blanket revocation could break legitimate workflows.
  - **1 WARN** for leaked-password protection. This setting remains unchanged in accordance with the owner's prior instruction.
- Current production Vercel deployment remains `READY` on main commit `3a76e34`; the latest 24-hour runtime-error query returned no runtime errors. This is not an end-to-end browser, payment, or mobile-network test.
- A Vercel runtime-error query without explicit team scope returned HTTP 403; the correctly scoped query succeeded. No access settings were changed.

### Provider model clarification

The current approved candidate list is **BitFuFu, Bitdeer, NiceHash, and Mining Rig Rentals**, with each member owning their own provider account and contract. These are candidates only: no live integration or verified provider payout is established by this audit. Older references in the 2026-12-21 snapshot to ViaBTC, F2Pool, and AntPool are historical and superseded.

### Safety decision remains unchanged

This follow-up was read-only. No production migrations, schema, RLS policies, grants, auth settings, secrets, user roles, balances, rewards, payments, withdrawals, or deployments were modified. The audit PR remains unmerged.


## Cross-module release gate snapshot — 2026-12-28

This section consolidates the current release evidence across the single
Rwanda AI Sales Agency application. It is a release checklist, not a claim
that every module is production-complete.

### Evidence-backed status

| Area | Current evidence | Remaining gate |
| --- | --- | --- |
| Main production site | Vercel production deployment is READY on main commit `3a76e34`; 24-hour runtime-error query returned no runtime errors. | Browser, authenticated-route, payment, and real-device E2E tests are still required. |
| Language switching | PR #677 adds storage-failure resilience; its Quality Gate and Verify Website checks passed. | Verify language switching and persistence on Android Chrome and across all translated routes. |
| Mobile header | PR #676 changes responsive header/readability behavior; its two CI checks passed. | Real Android viewport and interaction testing remains outstanding. |
| Network diagnostics | PR #662 adds a public diagnostics route; its two CI checks passed. | It cannot fix DNS failures that prevent the domain from resolving; test MTN and other carriers independently. |
| AI Market Place payment proof | PR #625 consolidates guest proof validation, method-specific payer rules, bounded cleanup, and exact unique-conflict handling; migration replay, rehearsal, Quality Gate, and website checks passed. | Add true concurrent-session behavioral tests and verify controlled end-to-end payment/reconciliation before live settlement. |
| Crypto Harvest Hub | PR #678 corrects the member-facing provider status; PR #675 documents the member-owned provider model and release gates. | Provider candidates remain unverified. No provider payout or live mining integration is established. |
| Mining settlement and payouts | PR #657 is designed to fail closed when independently authenticated provider evidence is absent. | It is not applied in production. Its fail-closed settlement migration supersedes the earlier settlement path and blocks new settlements until provider verification exists. Review commission policy and transactional behavior before any activation. |
| Supabase migration history | Production ledger has 154 entries; main contains 167 migration files. | SQL-body-to-ledger mapping and live-schema reconciliation are incomplete. No migration sync is authorized by this audit. |

### Other module capability boundaries

- **AI Africa Business Hub:** enquiry-led; do not represent it as an active paid vendor checkout until payment and seller settlement are tested.
- **AI World Studio:** content drafting/planning is available in the product scope; persistent history, credits/subscriptions, and automatic video rendering are not established by the evidence in this audit.
- **Global Campaign Center / Global Discovery:** campaign drafting and planning must not be described as external-platform publishing or automatic scheduling without a verified integration.
- **Rwanda Daily Morning:** the database structure and source-checking capability exist, but the latest production snapshot recorded zero published editions. Verify the full generation, review, publication, and visitor-read flow.
- **Notifications:** dashboard notifications are not proof of push, SMS, email, or background delivery. Test each delivery channel independently before promising it.

### Required release discipline

1. Keep all unfinished changes in reviewable pull requests; CI success alone is not production approval.
2. Do not merge or deploy a PR that changes wallet, payout, commission, or migration behavior until its behavioral tests and rollback/recovery path are reviewed.
3. Keep mining credits disabled unless rewards are independently verified as received and attributable costs are reconciled. Apply owner/referrer/member shares only to realized net profit: 20/0/80 without an eligible referrer; 15/5/80 with one.
4. Test role separation, member-to-member data isolation, admin-only operations, idempotency, duplicate submissions, failed withdrawals, and refund/reversal paths using disposable test data.
5. Record actual device, browser, network, and route evidence. Do not convert an untested item into a READY claim.

This snapshot changes documentation only. It does not authorize production
migrations, deployment, secret changes, provider connections, wallet credits,
member charges, or payouts.
