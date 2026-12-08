# Pool telemetry collector contract

## Purpose

This document defines the first safe collector milestone for Crypto Harvest Hub (CHH). It is a contract and implementation checklist, not a claim that a collector is deployed or running.

The collector may read member-created F2Pool watcher pages and submit observations to the signed CHH Edge Function. It must not request a member's general F2Pool API token, password, session cookie, or wallet credentials.

## Member consent and eligibility

1. A member creates a watcher link inside F2Pool and adds it to CHH voluntarily.
2. Before enabling scheduled collection, CHH must explain that a watcher URL is a bearer link: anyone who has it can view the page's permitted information without signing in.
3. Only permission level 1 watcher links (hashrate and worker-list visibility) are eligible for the first automated collector.
4. Permission levels that expose revenue or payment details are not eligible. Keep those links as manual/open-in-provider only.
5. A member must be able to pause collection and delete/revoke the watcher link. Deleting the CHH record must stop future collection; the member should also revoke the link at F2Pool if it was exposed.

## Collector requirements

- Run only in a trusted server environment; never in the browser, mobile app, or desktop renderer.
- Use an allowlisted HTTPS F2Pool host and the exact saved watcher URL.
- Do not follow redirects to a different host. Reject unexpected content types, oversized pages, malformed HTML, and parser ambiguity.
- Parse only the minimum required hashrate, unit, active worker count, and source observation time.
- Do not scrape revenue, payout details, balances, wallet addresses, account settings, or personal information.
- Use per-watcher rate limits, bounded timeouts, bounded response size, concurrency limits, and exponential backoff for transient errors.
- Do not log full watcher URLs, bearer tokens, page HTML, cookies, or secrets. Redact query strings and path keys in all logs.
- Sign the exact JSON body with HMAC-SHA256 using a server-only secret and submit it to `/functions/v1/ingest-pool-telemetry`.
- Use a unique UUID event_id for each distinct observation. Retry the same event with the same event_id; never create a new event_id merely to bypass a duplicate response.
- The ingestion endpoint remains the source of ownership truth: it looks up watcher_id and derives user_id server-side.
- A successful ingestion response means only that CHH accepted an authenticated collector observation. It does not verify the upstream provider statement.

## Freshness and trust semantics

- `fetched_at` means when CHH fetched the watcher page.
- `source_observed_at` means when the provider page says the metric was observed, if available.
- `data_status` remains `observed`; the collector must never submit `verified`.
- A missing or failed fetch must not overwrite the last successful snapshot with zero.
- The dashboard must distinguish recent, stale, unavailable, and never-synced data.
- Provider-reported unpaid amounts, if encountered, must not be collected in the first permission-1 milestone and must never become CHH withdrawable balance.
- No collector event may write to member balances or reward ledger.

## Operational controls required before production

- Deploy Edge Function only after high-entropy `POOL_TELEMETRY_INGEST_SECRET`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY` are configured in Supabase secret storage.
- Keep gateway JWT verification disabled only because the function performs mandatory HMAC verification; reject every request without a fresh valid signature.
- Store no provider credentials. Store HMAC secret only in the server secret store and rotate it if exposure is suspected.
- Add a scheduled server job with a bounded batch size and a per-watcher collection interval; do not run collection on page load.
- Add an admin kill switch, per-member pause, audit event, and collector health alert before enabling members.
- Test redirects, HTML changes, stale pages, revoked links, rate limits, replayed events, invalid signatures, and provider downtime in a staging project first.
- Begin with an opt-in pilot and permission-1 watcher pages only. Do not enable global collection until the pilot is stable.

## Explicit non-goals

This milestone is not a phone CPU miner, does not mine cryptocurrencies itself, does not promise rewards, does not create a withdrawal balance, and does not independently verify payouts or blockchain transactions.
