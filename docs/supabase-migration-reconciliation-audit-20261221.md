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

## Current status

Read-only inventory complete. SQL-body and live-schema reconciliation remains
pending. Production migration history is intentionally unchanged.
