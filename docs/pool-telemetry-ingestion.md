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

Duplicate collector event IDs are stored in `ingest_event_id` and protected by a unique index on `(watcher_id, ingest_event_id)`. The database RPC uses `ON CONFLICT DO NOTHING`, so concurrent replays of the same event do not create duplicate snapshots. The older provider-account-reference index remains separate and is not used as the event-id field.

No collector, cron schedule, F2Pool fetch/parser, or production deployment is included in this change. Until those exist, the dashboard correctly shows that automatic sync is not configured.

Snapshot ingestion now uses the service-role-only database RPC `ingest_member_pool_telemetry_snapshot`. In one database transaction it locks the global kill-switch row and the member-owned watcher row with `FOR SHARE`, verifies the collector is enabled, verifies explicit member opt-in and permission level 1, and checks the exact saved watcher URL before inserting an `observed` snapshot. Those row locks serialize a concurrent kill-switch disable or consent revocation against the insert: if revocation/disable commits first, ingestion is rejected; if ingestion obtains the lock first, the disable/revocation waits until that already-authorized insert commits. This is an atomic authorization boundary, not proof that F2Pool itself produced the data. Keep the global switch off until the external collector, parser fixture, and operational controls have been reviewed.

## F2Pool watcher permissions and collector policy

F2Pool documents watcher-page permission levels as: `1` for hashrate and worker-list visibility, `2` for revenue including payment information, and `3` for revenue without payment information. Watcher URLs can be opened without logging in, so treat each URL as a bearer credential: do not post it publicly, include it in analytics, or send it to an untrusted third party.

The first automated collector should use a watcher page configured for permission `1` only. That is sufficient for worker/hashrate monitoring and avoids collecting revenue or payment details. Do not ask members for their general F2Pool API token: API v2 exposes account-management operations in addition to read endpoints, and a token may have sensitive permissions. Do not create or delete watcher pages through the API from Crypto Harvest Hub. Members must create and revoke watcher links themselves in F2Pool settings.

If a member's watcher link may expose revenue or payout information, keep it in manual watcher-only mode until the member replaces it with a dedicated least-privilege link. The current ingestion endpoint is not a collector and does not inspect or infer watcher permissions from the page URL.

## Strict separation from financial records

The ingestion endpoint accepts observation-only fields: watcher/event/source identifiers, hashrate, active-worker count, hashrate unit, and source-observed timestamp. Unknown fields are rejected. It does not read or trust caller-supplied provider unpaid amounts, asset symbols, or payout status; the corresponding snapshot columns are explicitly stored as `null`.

Pool snapshots are never inputs to the verified reward-credit RPC and cannot create member balances, reward-ledger entries, or withdrawals. A reward claim can be confirmed only through the separate admin review flow, with an independently checked amount, asset, and provider event ID or transaction hash entered by the administrator. The application validates that a reference is present, but that validation is not automatic blockchain/provider verification: the administrator must check the official provider record or blockchain explorer before attesting.

A successful HMAC check proves only that the request was signed by a holder of the collector secret. It does not prove that F2Pool produced the observation, that a payment occurred, or that a balance is payable. Do not display observed hashrate or worker data as earnings.

## F2Pool permission boundary (official documentation)

The F2Pool API documentation defines read-only page permission `1` as access to mining hashrate and worker lists. Permission `2` includes revenue and payment information; permission `3` includes revenue information without payment information. CHH's collector must remain restricted to permission `1` and must not request, parse, store, or display revenue or payout fields from a watcher page.

Official references reviewed on 2026-12-07:
- F2Pool API v2 documentation: https://api.f2pool.com/v2/doc/en.html
- F2Pool help center — requesting an API token and permission scope: https://f2pool.zendesk.com/hc/en-us/articles/18678745644441-Web-request-an-API-token

These sources establish the permission meaning, not a stable HTML schema for watcher pages. Do not implement a page parser from guessed selectors or undocumented markup. A parser may be registered only after a sanitized, representative permission-1 fixture and its expected fields have been reviewed and tested. Until then, the job-claim worker must continue to fail closed before leasing work.
