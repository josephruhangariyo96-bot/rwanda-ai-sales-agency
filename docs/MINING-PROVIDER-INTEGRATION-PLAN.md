# Mining provider integration — safe rollout plan

## Objective

Connect the owner's real mining-pool accounts to Crypto Harvest Hub (CHH) for read-only monitoring first. The integration must report observed pool data without creating mining income, changing pool settings, initiating withdrawals, or crediting a member balance.

## Provider rollout

Implement provider adapters behind one normalized interface:

- `getAccountStatus()`: connection status, account identifier (masked in UI), currency and last successful sync.
- `getHashrate()`: current and historical hashrate with the provider's original unit and observation time.
- `getWorkers()`: worker identifier (masked where appropriate), online/offline/expired status, last share time and hashrate.
- `getPayoutHistory()`: provider payout records including amount, asset, timestamp, destination (masked) and transaction reference/hash when available.
- `healthCheck()`: authentication, permission and provider availability result.

Initial providers: F2Pool, ViaBTC and AntPool. Each adapter must be independently enableable; one provider outage must not break the others. Normalize units only after preserving the raw provider value and unit.

## Permission and secret policy

1. Use read-only or watcher credentials wherever the provider offers them.
2. Do not request permissions for wallet changes, payout threshold changes, manual withdrawals, hashrate distribution, revenue distribution, or account management.
3. Store credentials only in server-side secret storage. Never put provider secrets in Vite/browser variables, client responses, logs, database rows, GitHub, or chat.
4. Use a separate credential per provider/account where possible. Support rotation and immediate revocation.
5. Do not ask the owner to disclose passwords, 2FA codes, recovery codes, seed phrases or private keys.
6. If a provider cannot issue least-privilege credentials, keep that provider disconnected until a safe access method is agreed.

## Data integrity and ledger separation

- Pool hashrate, worker status, estimated earnings and pool-reported balances are telemetry, not spendable money.
- Keep provider observations in a dedicated telemetry/snapshot area with provider, account reference, observed-at timestamp, raw payload hash, normalized values and sync status.
- Do not insert telemetry into the user wallet, reward, commission, contract-payment or platform-revenue ledger.
- A payout record is a candidate for reconciliation, not proof of receipt in the business wallet.
- To recognize a real payout, independently verify the transaction on the relevant chain or receiving account, asset/contract, destination, amount, success/confirmation status and uniqueness. Record the verification evidence and reviewer.
- Never derive a fixed daily return or promise mining profit from hashrate alone.

## Reliability controls

- Server-side request timeouts, bounded retries with exponential backoff and provider-specific rate limits.
- Idempotent ingestion keyed by provider + provider account + immutable event/transaction identifier; where no stable event ID exists, use a documented deterministic fingerprint and reconciliation.
- Reject malformed, stale, negative or unsupported values; retain the raw response for audit subject to secret/PII redaction.
- Record last success, last failure, error category and sync lag. Alert admins when credentials expire, workers go offline, or data becomes stale.
- Provide per-provider enable/disable and a dry-run mode. Default to disabled until credentials and account ownership are verified.
- Admin-only connection management; member-facing views must be scoped to the authenticated owner's linked account and protected by RLS/server authorization.
- Never allow provider response text to instruct the application or AI to execute actions.

## Suggested normalized states

- `NOT_CONFIGURED`: no credentials or owner account connected.
- `PENDING_OWNER_VERIFICATION`: credentials supplied through approved secret storage, ownership not yet confirmed.
- `CONNECTED_READ_ONLY`: read-only health check passed.
- `DEGRADED`: provider reachable intermittently or data is stale.
- `AUTH_FAILED`: credentials rejected or required permission missing.
- `DISABLED`: owner/admin disabled the adapter.

## Owner onboarding — required before live connection

Official account entry points and registration guidance:

- F2Pool: https://www.f2pool.com/ — [official registration instructions](https://f2pool.zendesk.com/hc/en-us/articles/360058272972-Web-registration-and-login). Registration requires an email activation step. Some coins support anonymous wallet-address mining, but that does not create an account or permit account management.
- ViaBTC: https://www.viabtc.com/ — [official registration instructions](https://support.viabtc.com/hc/en-us/articles/7207417288591-How-to-Register-and-Log-in-to-Your-ViaBTC-Account). Registration uses email verification; enable Google Authenticator/2FA.
- AntPool: https://www.antpool.com/ — use the official site’s account registration flow and enable its available account security. API credentials are created from the account's API area only after sign-in; use read-only permissions where offered.

For each provider, the owner must:

1. Create or confirm their own provider account and enable 2FA.
2. Confirm that real compatible mining hardware or a legitimate existing hashrate source is present. A phone-only setup, a pool account by itself, or this agency dashboard does not create Proof-of-Work hashrate or mining revenue.
3. Create a least-privilege read-only API credential or watcher link in the provider's official dashboard.
4. Add the credential only through the approved private server-secret workflow; never paste it into this PR, source code, a browser field, or chat.
5. Confirm the account label and supported currency, then run a read-only health check.
6. Review a sample account/worker/payout response before enabling scheduled synchronization. Start with one provider and one account; add the others only after the first read-only integration passes.

If the owner has no provider account or no actual mining activity, show the provider as `NOT_CONFIGURED`; do not fabricate workers, hashrate, balances or earnings.

## Acceptance tests before merge/deploy

- Unit tests for each adapter's authentication, response parsing, units, missing fields, malformed values, rate limits and timeout behavior.
- Contract tests with redacted provider fixtures; no live credentials in CI.
- Authorization tests proving non-admin users cannot manage provider credentials and users cannot read another user's account telemetry.
- Tests proving telemetry ingestion cannot write wallet balances, rewards, commissions, contract payments or platform revenue.
- Duplicate payout/event ingestion is idempotent.
- Stale data and provider failures are visible and never represented as zero earnings or successful connection.
- Secret scanning and log-redaction tests pass.
- Staging test with the owner's actual read-only account, followed by human review before production enablement.

## F2Pool-specific notes

F2Pool's v2 API uses HTTPS POST requests with JSON and the `F2P-API-SECRET` request header. Its documentation lists account, asset, hashrate, worker and transaction/payout query endpoints, alongside sensitive account-management and withdrawal operations. The adapter must allowlist only read endpoints and must never call wallet-change, manual-withdrawal, payout-threshold, hashrate-distribution or revenue-distribution operations.

Official references:

- https://api.f2pool.com/v2/doc/en.html
- https://f2pool.io/mining/support/

## Current release gate

This document is an implementation contract, not evidence that any provider is connected. Do not mark F2Pool, ViaBTC or AntPool connected until the owner has supplied credentials through secure hosting settings and a real read-only staging health check succeeds. Do not merge or deploy provider code until the acceptance tests above pass and the relevant database migration has been reconciled against the current production schema.

## Verified merged-mining catalog (checked 2026-12-15)

This catalog is provider-specific and must be rechecked against official documentation before each release. Merged rewards are not independent free mining: they require active compatible hashrate, enabled merged-mining settings, and valid payout addresses.

### F2Pool

The current F2Pool merged-mining guide lists:

- BTC merged rewards: HTR, NMC, ELA, FB and NAT.
- LTC merged rewards: DOGE, BELLS, PEP, LKY, DINGO and SOQ.
- PRL merged reward: NOCK.

Wallet addresses must be configured for each supported merged asset. Payout schemes and thresholds differ by asset; do not show estimated pool rewards as withdrawable funds. Official sources:

- https://f2pool.zendesk.com/hc/en-us/articles/22972592277401-Web-Merged-mining-guide
- https://f2pool.zendesk.com/hc/en-us/articles/44614159451033-Merged-mining-coin-wallet-address-info-and-thresholds

### ViaBTC

ViaBTC's current merged-mining help page lists BTC mining rewards NMC and FB, and LTC mining rewards DOGE, BELLS, PEP and DINGO. Its mining-connection page also lists active pool connections for BTC, BCH, LTC, ZEC, DASH and KAS. Do not infer merged rewards for BCH, ZEC, DASH or KAS from pool availability alone. Official sources:

- https://support.viabtc.com/hc/en-us/articles/7207416775951-What-is-Merged-Mining
- https://support.viabtc.com/hc/en-us/articles/14367481714191-Mining-Connection-Address-Information

### AntPool

AntPool merged-mining coin support is not confirmed in this catalog. Keep its merged-mining list marked `UNVERIFIED` until current official AntPool documentation confirms each parent algorithm, auxiliary asset, payout conditions and required wallet configuration.

### Product behavior

The UI must display provider, parent coin, merged asset, algorithm, source URL, last-verified date, payout threshold (only when sourced), and a clear requirement for active hashrate. Never label an unsupported coin as available, and never imply that account creation or a free dashboard creates hashrate.

## Owner-friendly watcher alternative

For an owner who has no mining hardware yet but wants to prepare provider monitoring, prefer a provider-generated read-only watcher/viewer link where supported instead of asking for a full API key as the first step.

- F2Pool documents read-only page links (watcher links) for sharing selected mining data. The owner should create the link inside the official account, select the minimum visibility, and be able to revoke it. Do not treat a watcher link as proof of active mining; it only displays existing pool data. Official help center: https://f2pool.zendesk.com/hc/en-us
- ViaBTC documents Watcher URLs that let a recipient view owner-selected mining information without permission to modify the account. The owner can create and revoke the watcher from the official dashboard. Official guide: https://www.viabtc.com/en/blog/Features-viabtc-watcher-url-explained-data-access-and-account-permissions-963
- ViaBTC API keys are a separate integration method. Its official setup guide says keys are created in Account Management → API Management and supports an IP whitelist. Never request the owner to paste an API secret or watcher URL into chat; use the approved private server-secret/configuration workflow only. Official guide: https://support.viabtc.com/hc/en-us/articles/7207443487887-What-is-API-and-How-to-Set-Up

A watcher link is still a credential: store it server-side, restrict access, mask it in admin UI, provide revoke/rotate instructions, and never expose it in client-side JavaScript, logs, analytics, or database rows readable by members. If the platform cannot securely ingest a provider watcher, keep it as a manual owner-only monitoring link and do not claim an automated integration. No hardware/hashrate means the dashboard remains `NOT_CONFIGURED` or `NO_ACTIVE_WORKERS`, not a fabricated mining state.
