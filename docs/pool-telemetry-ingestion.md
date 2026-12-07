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
