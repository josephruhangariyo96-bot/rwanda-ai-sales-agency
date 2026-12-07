# Signed pool telemetry ingestion

This is a server-to-server ingestion boundary for F2Pool read-only watcher observations. It is not an F2Pool integration by itself: a separately operated collector must fetch the member's saved watcher page, parse its current data, and sign the exact JSON body.

## Request

POST to `/functions/v1/ingest-pool-telemetry` with:
- `x-chh-timestamp`: Unix timestamp in seconds or milliseconds, within five minutes of server time.
- `x-chh-signature`: lowercase/uppercase hex HMAC-SHA256 of `<timestamp>.<exact raw request body>`, using `POOL_TELEMETRY_INGEST_SECRET`.
- JSON: `watcher_id`, unique UUID `event_id`, exact `source_url` saved for that watcher, and optional numeric/label/time telemetry fields.

The function looks up the watcher server-side, derives `user_id` from that row, and rejects a different source URL. It never accepts a caller-supplied user ID. The service-role key remains server-side.

## Required Supabase function secrets

Set `POOL_TELEMETRY_INGEST_SECRET`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY` in the Edge Function secret store. Use a newly generated high-entropy secret; never commit it, place it in a VITE variable, or share it in chat.

The function uses HMAC authentication itself, so deploy with gateway JWT verification disabled only after setting the HMAC secret. Do not expose this endpoint to browsers. Restrict collector network access and rotate the HMAC secret if exposed.

## Trust boundary

Every accepted snapshot is forced to `data_status = observed`. HMAC authenticates the collector, not the upstream F2Pool page or the accuracy of its parser. The function does not independently verify provider statements, payout, or blockchain transactions. Provider unpaid amounts remain informational and never become Hub balances or withdrawals.

Duplicate event IDs are protected by a database unique index on `(watcher_id, provider_account_ref)` and PostgREST `on_conflict` with `resolution=ignore-duplicates`. This makes duplicate handling atomic for concurrent submissions. It does not guarantee exactly-once delivery across unrelated event IDs, nor does it establish provider authenticity.

No collector, cron schedule, F2Pool fetch/parser, or production deployment is included in this change. Until those exist, the dashboard correctly shows that automatic sync is not configured.

## F2Pool watcher permissions and collector policy

F2Pool documents watcher-page permission levels as: `1` for hashrate and worker-list visibility, `2` for revenue including payment information, and `3` for revenue without payment information. Watcher URLs can be opened without logging in, so treat each URL as a bearer credential: do not post it publicly, include it in analytics, or send it to an untrusted third party.

The first automated collector should use a watcher page configured for permission `1` only. That is sufficient for worker/hashrate monitoring and avoids collecting revenue or payment details. Do not ask members for their general F2Pool API token: API v2 exposes account-management operations in addition to read endpoints, and a token may have sensitive permissions. Do not create or delete watcher pages through the API from Crypto Harvest Hub. Members must create and revoke watcher links themselves in F2Pool settings.

If a member's watcher link may expose revenue or payout information, keep it in manual watcher-only mode until the member replaces it with a dedicated least-privilege link. The current ingestion endpoint is not a collector and does not inspect or infer watcher permissions from the page URL.


## Atomic final-write authorization

The final snapshot write now uses the service-role-only
`ingest_crypto_pool_telemetry_snapshot` database function. It locks the global
collector-control row and the exact member watcher row with shared row locks,
rechecks that the kill switch is enabled, the watcher URL matches, automatic
sync remains opted in, and permission level is exactly 1, then inserts the
snapshot in the same transaction.

This closes the check-then-write race where a member could opt out or an
administrator could disable the collector after an earlier HTTP lookup but
before the snapshot insert. Concurrent updates wait for the transaction to
finish; a request that starts after the opt-out/disable is committed is rejected.
The RPC accepts only hashrate, unit, worker count and observation time, forces
all revenue/payment fields to null, preserves `observed` status, and never
touches member balances or reward ledger. Duplicate event IDs remain
idempotent through the unique index.
