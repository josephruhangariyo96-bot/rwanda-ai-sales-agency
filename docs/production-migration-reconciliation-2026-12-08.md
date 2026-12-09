# Production Supabase migration reconciliation — 2026-12-08

## Scope and safety

This report compares the production Supabase migration history with the SQL migration files on the repository's current `main` branch. The comparison is read-only.

No production DDL was executed, no rows were inserted into `supabase_migrations.schema_migrations`, and no payment, reward, wallet, or withdrawal data was changed.

## Current inventory

| Measure                                                           | Count |
| ----------------------------------------------------------------- | ----: |
| Migrations recorded as applied in Supabase                        |    68 |
| SQL migration files on `main`                                     |    45 |
| Exact version-and-name matches                                    |    16 |
| Applied migrations with same-name files but different versions    |    26 |
| Applied migrations without an exact-version source file on `main` |    52 |
| Of those 52, no same-name source file exists on `main`            |    26 |

The categories reconcile as follows: 68 applied migrations = 16 exact matches + 26 same-name/different-version pairs + 26 with no same-name file. The 52 applied migrations without exact-version source are the latter two groups combined.

## PR #78 source recovery

PR #78 changes 32 migration files. Of these, 30 restore applied migration versions that are currently missing from `main`; the other 2 already have a source file on `main` and must be reviewed as modifications, not counted as newly recovered sources.

After the 30 missing-source recoveries in PR #78, **22 applied migration versions would still lack exact-version source files on `main`**.

The 26 same-name/different-version pairs also require SQL-level equivalence review. Filename similarity alone does not establish SQL equivalence. In particular, quoted string and regular-expression differences must be preserved and tested against the exact SQL recorded as applied.

## Historical release-branch comparison

The earlier inventory compared production history with release branch `release/agency-unified-2026-12-07` at commit `95b51034bb35fc606b686843597e34c1ba535af8`. Those figures are historical and must not be treated as a current-`main` inventory:

| Measure                                                                       | Count |
| ----------------------------------------------------------------------------- | ----: |
| Applied migrations                                                            |    68 |
| SQL migration files in the release branch                                     |    52 |
| Exact version matches                                                         |    14 |
| Same-name migrations with different timestamps                                |    22 |
| Applied migrations with no same-name source in the release branch             |    32 |
| Release-branch files with neither exact-version nor same-name applied mapping |    16 |

For that historical comparison, 20 of the 22 same-name pairs were lexically equivalent after ignoring comments and whitespace outside quoted literals. Two require explicit review: `harden_public_payment_and_lead_rpcs` (consent-guard expression) and `serialize_public_submission_rate_limits` (quoted email-regex backslash sequence). These observations are not a substitute for integration tests.

## Required remediation

1. Review the 30 source recoveries in PR #78 against the exact SQL stored in production migration history.
2. Locate and recover the remaining 22 exact-version sources from trusted history or backups. Do not reconstruct SQL from filenames alone.
3. Compare all 26 same-name/different-version pairs at SQL level, recording hashes and executable differences.
4. Review the 16 historical release-only files against the live schema and data before deciding whether any are still required.
5. Establish a canonical migration directory and document any intentional baseline or squash strategy with a reproducible schema snapshot.
6. Rehearse the reconciled plan against a staging or production clone. Verify schema, RLS, grants, functions, indexes, and critical customer/payment flows.
7. Apply changes to production only after review and explicit release approval.

## Explicit prohibitions

- Do not bulk-run all SQL files in a release branch.
- Do not insert rows directly into Supabase migration history merely to silence drift.
- Do not drop or recreate production tables, or reset the project, to make histories align.
- Do not run wallet, reward, commission, payment, or withdrawal backfills without a separately reviewed, idempotent plan.

## Update — 2026-12-09

Two additional migrations have since been applied to the linked production project and their source files are present on `main`: `20261209085552_enforce_single_admin_role` and `20261209085726_serialize_public_intake_rate_limits`. The 30 recovered files in the source-recovery change are historical migrations already recorded as applied; restoring their source files does not mean they should be executed again. The 22 remaining exact-version gaps identified in the 2026-12-08 snapshot still require trusted-source recovery and SQL review.
