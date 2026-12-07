# Production release audit — 2026-12-07

## Consolidated release branch

The candidate integration branch is `release/agency-unified-2026-12-07`. It consolidates the stacked CHH, member reward ledger, referral/withdrawal safety, F2Pool read-only telemetry, device-pairing, and Windows desktop CI work into one reviewable release candidate.

The release branch has passed the repository workflow (Prettier, lint, tests, and frontend build) on the main integration changes. Migration filename collisions were corrected, and the incorrect uniqueness index on `(watcher_id, provider_account_ref)` was removed. Snapshot idempotency is instead enforced with the dedicated `ingest_event_id` unique index in the atomic ingestion migration.

## Live application routes checked

The production Agency site and these routes returned HTTP 200 during the read-only check:

- `/`
- `/crypto-harvest-hub`
- `/crypto`
- `/ai-world-studio`
- `/business-hub`
- `/studio`

HTTP 200 confirms the route responds; it does not prove authenticated writes, AI provider billing, or financial settlement are operational.

## Deployment gate

The Vercel team is on Hobby and Vercel rejected new Preview deployments with `api-deployments-free-per-day` after more than 100 deployments in the rolling 24-hour window. The two duplicate Agency Preview projects have had Preview deployments disabled (the projects were not deleted). The canonical Agency and standalone CHH Production deployments remain in place.

Do not claim a new Production deployment until Vercel accepts a build and the resulting deployment is verified. No paid plan change was made.

## Supabase migration drift — production action blocked

The connected Supabase project is healthy, but its applied migration history is not aligned with the repository:

- Supabase reports 62 applied migration versions.
- The consolidated repository branch contains 52 migration files.
- 47 applied versions are not represented by a matching migration file in the repository.
- 38 repository migration versions are not present in the applied database history.

This means migrations must not be bulk-pushed to Production. Reconcile the migration history and validate the pending SQL against a staging database first. A staging Supabase branch was not created because the quoted branch compute cost is USD 0.01344 per hour and no paid-resource approval was given.

## Edge Functions and F2Pool

The Supabase project currently lists no deployed Edge Functions. The release branch contains the read-only telemetry worker/ingest function sources, but these are not live until the required migrations, secrets, and function deployments are verified. The global collector kill switch defaults to OFF. The collector must remain disabled until a real provider adapter is validated. Pool telemetry is informational only and must never be credited as a reward balance.

## Financial and security boundaries

- Reward balances are credited only through the admin-reviewed, idempotent claim ledger.
- A withdrawal record is not a transfer; paid status requires an external transaction reference.
- Referral commissions are not guaranteed income. Commission creation remains fail-closed in this candidate until the database migration source and invariants are fully reconciled.
- Device pairing does not start mining and does not prove hashrate, worker activity, or revenue.
- No production database migration, reward credit, withdrawal, provider credential change, or Production promotion was performed during this audit.

## Next release gates

1. Reconcile the Supabase migration history against the repository and validate all pending migrations in a staging database.
2. Deploy and verify the required Edge Functions with the collector kill switch still OFF.
3. Confirm server-only environment variables and run authenticated CHH, pairing, admin, and AI-provider smoke tests.
4. Obtain a successful Vercel build after the current Hobby rate-limit window expires, or obtain explicit approval for an eligible commercial plan.
5. Promote the verified candidate to Production and re-check every public route and authenticated workflow.
