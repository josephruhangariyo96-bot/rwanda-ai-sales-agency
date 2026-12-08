# Production Supabase migration reconciliation — 2026-12-08

## Scope and safety

Read-only comparison of the production Supabase migration history with the SQL files present in the release branch `release/agency-unified-2026-12-07` at `95b51034bb35fc606b686843597e34c1ba535af8`.

No production DDL was executed, no rows were inserted into `supabase_migrations.schema_migrations`, and no payment, reward, wallet, or withdrawal data was changed.

## Current `main` follow-up audit (2026-12-08 02:36 UTC)

The inventory below is the original historical comparison against the release branch named above. It is not a current-`main` inventory. A fresh read-only comparison against Supabase applied history and the repository's current `main` migration directory found:

| Measure | Current result |
|---|---:|
| Applied migrations in Supabase | 68 |
| SQL migration files on `main` | 45 |
| Exact version-and-name matches | 16 |
| Applied migrations with same-name files but different versions | 26 |
| Applied migrations without an exact source file on `main` | 52 |
| Of those 52, no same-name file exists on `main` | 26 |

PR #78 changes 32 migration files. Of these, 30 restore applied migration versions that are currently missing from `main`; the other 2 are already present on `main` and must be reviewed as modifications rather than counted as newly recovered sources. Therefore, after the 30 missing-source recoveries in PR #78, **22 applied migration versions would still lack exact-version source files on `main`**. The 26 same-name/different-version pairs also require SQL-level equivalence review; filename similarity is not proof of equivalence.

This follow-up was computed from the live migration version/name list and the current `main` directory listing. It did not execute SQL or change production state. Keep the historical release-branch inventory below for audit traceability, but use this follow-up section for current-`main` planning.

## Inventory

| Measure | Count |
|---|---:|
| Migrations recorded as applied in Supabase | 68 |
| SQL migration files in release branch | 52 |
| Exact version matches | 14 |
| Same-name migrations with different timestamps | 22 |
| Applied migrations with no same-name source file in release branch | 32 |
| Release-branch migrations not recorded as applied by exact version | 38 |
| Of those 38, same-name timestamp variants | 22 |
| Of those 38, no exact applied version or same-name applied migration | 16 |

The categories reconcile: 68 = 14 + 22 + 32; 52 = 14 + 22 + 16.

## Same-name, different-version pairs

| Applied version/name | Release-branch file |
|---|---|
| 20261205131939_harden_public_payment_and_lead_rpcs | 20261205132000_harden_public_payment_and_lead_rpcs.sql |
| 20261205132005_normalize_crypto_transaction_uniqueness | 20261205132500_normalize_crypto_transaction_uniqueness.sql |
| 20261206120841_restrict_public_customer_rpcs | 20261206130000_restrict_public_customer_rpcs.sql |
| 20261206120930_restore_rpc_compat_until_deploy | 20261206133000_restore_rpc_compat_until_deploy.sql |
| 20261206121408_restrict_member_withdrawal_updates | 20261206140000_restrict_member_withdrawal_updates.sql |
| 20261206121743_align_withdrawal_review_statuses | 20261206143000_align_withdrawal_review_statuses.sql |
| 20261206122252_finalize_server_only_customer_rpcs | 20261206150000_finalize_server_only_customer_rpcs.sql |
| 20261206122533_atomic_admin_crypto_withdrawal_audit | 20261206153000_atomic_admin_crypto_withdrawal_audit.sql |
| 20261206122646_use_rls_for_admin_withdrawal_audit | 20261206154500_use_rls_for_admin_withdrawal_audit.sql |
| 20261206123548_add_audited_referral_commission_review | 20261206160000_add_audited_referral_commission_review.sql |
| 20261206125204_expand_global_crypto_opportunity_catalog | 20261206170000_expand_global_crypto_opportunity_catalog.sql |
| 20261206125326_index_crypto_hub_foreign_keys | 20261206171000_index_crypto_hub_foreign_keys.sql |
| 20261206125701_verify_crypto_asset_identity | 20261206172000_verify_crypto_asset_identity.sql |
| 20261206125755_enforce_verified_asset_publication | 20261206173000_enforce_verified_asset_publication.sql |
| 20261206125843_require_asset_classification_for_published_rewards | 20261206174000_require_asset_classification_for_published_rewards.sql |
| 20261206125909_require_official_asset_identity_source | 20261206175000_require_official_asset_identity_source.sql |
| 20261206133825_crypto_ai_daily_idempotency_lock | 20261206133751_crypto_ai_daily_idempotency_lock.sql |
| 20261206193722_consolidate_customer_admin_rls | 20261206194000_consolidate_customer_admin_rls.sql |
| 20261206202903_serialize_public_submission_rate_limits | 20261206203000_serialize_public_submission_rate_limits.sql |
| 20261206210610_add_verified_pow_network_registry | 20261206211000_add_verified_pow_network_registry.sql |
| 20261206220915_secure_crypto_device_pairing_rate_limit | 20261207001000_secure_crypto_device_pairing_rate_limit.sql |
| 20261206220950_atomic_crypto_device_pairing_exchange | 20261207003000_atomic_crypto_device_pairing_exchange.sql |

Twenty pairs are lexically equivalent after ignoring comments and whitespace outside quoted literals. Two pairs contain executable SQL differences, detailed below.


## SQL comparison of timestamp variants

The 22 same-name pairs were compared against the exact SQL statements stored in the production `supabase_migrations.schema_migrations` rows.

- 20 pairs are lexically equivalent after removing comments and whitespace outside quoted literals.
- 2 pairs are not lexically identical and need explicit review:
  - `harden_public_payment_and_lead_rpcs`: the release-branch `submit_lead` expresses the consent guard through a boolean variable (`v_consent`) while the applied source compares the consent value directly. These expressions appear logically equivalent; confirm with tests before treating the files as canonical equivalents.
  - `serialize_public_submission_rate_limits`: the release-branch email regular expression contains a different backslash sequence inside a quoted regex literal than the applied SQL. Under standard PostgreSQL string handling this can change regex behavior; preserve the applied expression for historical reconstruction and add a regression test for email validation.

The other 20 are whitespace/comment-only differences according to a quote-aware lexical comparison; this is not a substitute for integration testing.

## Applied migrations with no same-name source file in release branch

```text
20261204121517_initial_ai_world_studio_schema
20261204121525_add_crypto_payments
20261204121911_secure_public_submission_functions
20261204122001_fix_payment_reference_generator
20261204123021_restrict_admin_security_function_execution
20261204133444_fix_public_pricing_plan_read_policy
20261204233027_harden_admin_rls_policies_and_role_rpc
20261205100352_tighten_public_rpc_execute_grants
20261205100428_restrict_role_lookup_to_current_user
20261206000233_create_orders_table
20261206000350_create_order_items_table
20261206000532_create_profiles_table
20261206000832_link_customer_orders_and_secure_customer_access
20261206000855_lock_down_profile_trigger_function
20261206001505_add_rate_limits_to_public_payment_access
20261206001524_admin_only_payment_attempt_audit
20261206004913_remove_redundant_payment_admin_policies
20261206004940_optimize_payment_access_attempts_admin_rls
20261206005013_add_payment_attempts_primary_key_and_order_payment_index
20261206111020_crypto_harvest_secure_foundation
20261206112138_crypto_admin_withdrawal_review_policy
20261206113046_crypto_referral_attribution_foundation
20261206113137_crypto_referral_attribution_visibility
20261206113714_crypto_referral_commission_evidence
20261206113729_secure_create_verified_referral_commission
20261206113744_fix_crypto_commission_audit_columns
20261207203129_revoke_existing_public_table_privileges
20261207203138_tighten_postgres_public_table_default_privileges
20261207203750_audit_only_crypto_admin_mutations
20261207203809_revoke_withdrawal_delete_grant
20261207203948_make_crypto_audit_log_rpc_only
20261207204218_atomic_admin_payment_verification
```

## Release-branch migrations not recorded as applied by exact version

The following 16 have neither an exact version entry nor a same-name applied migration in the current production history:

```text
20261206180000_optimize_crypto_claim_rls_and_indexes.sql
20261206183000_harden_crypto_withdrawals_and_wallet_rls.sql
20261206190000_consolidate_crypto_read_policies.sql
20261207100000_credit_verified_crypto_claims_to_member_balance.sql
20261207120000_add_member_pool_watcher_links.sql
20261207140000_add_read_only_pool_telemetry_snapshots.sql
20261207180000_member_opt_in_pool_sync.sql
20261207190000_add_pool_telemetry_job_queue.sql
20261207190001_bound_crypto_pairing_rate_limit_counter.sql
20261207200000_claim_pool_telemetry_jobs.sql
20261207200001_secure_crypto_device_revocation.sql
20261207210000_settle_pool_telemetry_jobs.sql
20261207220000_guard_pool_telemetry_lease_concurrency.sql
20261207230000_get_leased_pool_watcher_source.sql
20261207240000_guard_pool_watcher_source_with_kill_switch.sql
20261207250000_atomic_pool_telemetry_snapshot_ingest.sql
```

## Source recovery PR

PR #78 (`recovery(db): restore applied Supabase migration sources`) restores 30 missing applied migration files and corrects 2 existing files using the exact SQL statements recorded in production migration history. This is source recovery only and does not execute SQL.

The recovered files still require review, CI, and merge approval. The PR does not reconcile the 22 timestamp variants or the 16 release-only migrations.

## Required remediation sequence

1. Recover the exact source SQL for all 32 applied migrations missing from the release branch. Search the historical PR/branch artifacts, migration authoring system, and trusted backups. Do not recreate them from names alone.
2. Compare all 22 timestamp variants against the exact SQL that was applied. Record hashes and semantic differences; a shared filename suffix is insufficient.
3. Compare the 16 unapplied release files with the live schema and data. Identify prerequisites, idempotency, locking, and data backfills.
4. Restore a canonical migration directory and document any intentional baseline/squash strategy with a reproducible schema snapshot.
5. Rehearse the resulting migration plan against a production clone/staging database, then verify schema, RLS, grants, functions, indexes, and critical user/payment flows.
6. Only after review and explicit release approval, apply the reconciled migration plan to production.

## Explicit prohibitions

- Do not bulk-run all SQL files in the release branch.
- Do not mark migrations applied by directly inserting into the Supabase migration history table merely to silence drift.
- Do not drop/recreate production tables or reset the project to make histories align.
- Do not run wallet, reward, commission, payment, or withdrawal backfills without a separately reviewed idempotent plan.
