# Crypto Harvest Hub — Phone-first mining companion

Last reviewed: 2026-12-07.

## Goal

A member must be able to use Crypto Harvest Hub comfortably from an Android phone, iPhone, tablet or desktop browser. A phone is a supported control and monitoring device; it is not automatically a profitable proof-of-work miner.

## Supported mobile modes

### 1. Phone as a dashboard and controller

Available through the responsive authenticated web app/PWA:
- Sign in and view verified opportunities, account balances and claim status.
- Start the global daily activity tracker, record completed tasks and submit a reward claim for review.
- View referral records and commissions already verified by the backend.
- Manage public receive addresses and submit withdrawal requests for review.
- Open official provider pages and monitor the member's own provider account.
- Use the same account on phone and desktop; all payable balances remain server-side.

A daily activity session is an activity log only. It does not start a miner, create hashrate, or earn a reward by itself.

### 2. Remote pool / cloud provider monitored from a phone

This is the preferred direction for phone-first mining if a legitimate provider supports the member's region and offers an official account API:
- Actual mining runs on provider-owned infrastructure or compatible hardware, not in the phone browser.
- The member controls the provider account from the official provider app/site.
- The Hub may display read-only provider-confirmed hashrate, worker state, accrued balance and payout history after a secure per-member integration is built.
- The phone can monitor sessions and claims while the remote provider does the compute work.
- Do not call a provider "cloud mining" or show estimated returns until its operator, contracts, fees, payout rules, regional eligibility and withdrawal evidence are independently reviewed.

**Status: first mobile monitoring step implemented.** Members can save and open their own F2Pool read-only watcher URLs from the Crypto Hub mobile dashboard. The URL is validated as HTTPS on an F2Pool domain and stored under the signed-in member with row-level security. No API token is collected or stored. The Hub opens the provider's own read-only page; it does not yet import telemetry. The member dashboard also displays the read-only verified reward balance and recent credit ledger from the server-side balance tables; members cannot write credits from the client. F2Pool documents read-only watcher pages and their permission levels at https://api.f2pool.com/v2/doc/en.html and https://f2pool.io/mining/support/. Do not reuse the site owner's API token to display members' balances.

### 3. Native mobile miner

Only support this when a coin/provider publishes an official mobile application that explicitly supports mining on the user's phone and permits the user's region/device:
- Link to the provider's official distribution page only after review.
- Explain algorithm, expected device compatibility, energy/data use, battery degradation, heat, fees and minimum payout.
- Require the member to opt in on the device; show a visible active state and a stop/pause route.
- Never sideload an unknown APK, run hidden background mining, bypass Android/iOS restrictions, or ask for seed phrases/private keys.
- Do not imply that a generic Android/iPhone can mine ASIC/GPU algorithms efficiently.

**Status: no native phone miner is bundled or enabled.** The Hub remains a mobile dashboard and read-only pool monitor until a supported official app/provider is reviewed.

## Mobile UX requirements

- Responsive layout from 320 CSS px width; no horizontal page scrolling.
- Touch targets at least 44 CSS px, labels visible, inputs use mobile-friendly types and autocomplete.
- Forms must remain usable with the on-screen keyboard and browser zoom.
- Buttons must state whether they start an activity tracker, open a provider, submit a claim or request a withdrawal.
- Preserve loading, empty, error and stale-data states. Never render missing provider telemetry as zero.
- PWA installation is optional; the authenticated website must still work in a normal mobile browser.
- No private keys, seed phrases, pool passwords or provider API secrets in local storage, URLs, logs or client bundles.

## Backend and provider integration milestones

1. Provider registry: identify official mobile app availability, supported algorithms, supported countries, fees, minimum payouts, and official API endpoints. F2Pool read-only watcher URL management is implemented; direct API telemetry sync is not.
2. Per-member provider authorization: use watcher links for initial read-only access; later add provider-supported API authorization with encrypted server-side storage, narrow scopes, revocation and audit logs. Never ask members to paste broad-scope API tokens.
3. Server-side polling/webhooks: verify signatures, timestamps, member/provider account mapping, replay protection, idempotency and data freshness.
4. Provider-confirmed ledger: only credit amounts reconciled to the provider's authoritative records and payout references. Claims entered by a member stay pending.
5. Mobile dashboard: show provider, account/worker status, confirmed metrics, source timestamp, fees and payout threshold. Mark unsupported metrics as unavailable.
6. Real-device testing: Android Chrome/PWA, iOS Safari/PWA, low-bandwidth connections, interrupted sessions and account switching.

## Acceptance criteria before announcing phone mining as live

- Android and iOS users can sign in and complete all supported member tasks without horizontal scrolling.
- A phone session cannot fabricate mining work or create withdrawable rewards.
- The Hub can open a member's own provider watcher page without exposing another member's account or the platform's admin API token. Imported telemetry requires a separate secure integration.
- Every displayed hashrate, reward or payout has a provider source and freshness timestamp.
- Provider API failures, stale data and missing metrics are clearly visible.
- No native miner starts without explicit user consent and an immediate stop control.
- Rwanda and each target market's applicable legal requirements are reviewed before monetized crypto services are enabled.


## Provider account connection and telemetry separation

The member's F2Pool watcher URL is a link to their provider page, not an authenticated API connection. Until an official per-member API authorization or trusted provider webhook is implemented, the Hub must show the connection as **Linked — watcher only / telemetry not synced**. Never label a saved URL as an active mining connection.

The additive `crypto_member_pool_snapshots` table is the server-ingestion boundary for future read-only telemetry:
- Members can select only snapshots belonging to their own watcher/account.
- Only `service_role` can write snapshots; the member browser cannot insert, update, or delete them.
- Each snapshot records source time and fetch time, plus a status of observed, verified, stale, or unavailable.
- `provider_reported_unpaid_amount` is explicitly informational. It is not a Hub balance, confirmed payout, or withdrawal entitlement.
- Only a separately reconciled, independently verified payout/claim may enter `crypto_reward_ledger` and update `crypto_member_balances` through the restricted ledger RPC.
- A provider API integration must use narrow read-only scopes, encrypted server-side credentials, explicit member consent, revocation, account ownership checks, freshness limits, replay protection, and audit logging. Never collect pool passwords, seed phrases, private keys, or broad admin tokens.

### Display state rules
1. No watcher: `Not connected`.
2. Watcher saved, no snapshot: `Linked — watcher only; no telemetry synced`.
3. Snapshot with `observed`: `Provider-reported (not independently verified)`.
4. Snapshot with `verified`: show source and observed-at timestamp, but keep unpaid/provider amounts outside the Hub reward balance.
5. Old snapshot: `Stale`; failed fetch: `Unavailable`. Do not replace either state with zero.
6. A provider-reported payout becomes a Hub reward only after reconciliation to an authoritative payout reference/transaction and the existing verified-ledger process.


### F2Pool authorization safety decision

F2Pool's official API v2 uses an `F2P-API-SECRET` request header. Its API-token guidance warns that some permissions can change payout wallets and thresholds, withdraw funds, and manage subaccounts. Therefore the Hub must **not** ask members to paste their general API token into a browser form or store it in client-side code.

For the first release:
- Continue to use member-generated read-only watcher links, with the least permissions the member needs.
- Where only worker/hashrate monitoring is needed, prefer a maintainer/read-only view that does not expose revenue or payout details.
- Treat a watcher URL as a bearer link: anyone who receives it may see the information allowed by that link. Members should revoke/regenerate it if exposed.
- Do not attempt to create/delete watcher pages through the API from the Hub until a narrowly scoped, read-only authorization flow is confirmed with F2Pool.
- A future server-side API integration must be opt-in, per member, restricted to read-only endpoints, protected by an encrypted secret store, IP allowlisting where supported, audit logs, and a member revocation path. Never expose the API secret to the browser.
- If F2Pool cannot provide a permission set that is provably read-only, keep the watcher-link-only mode and do not integrate the token.

Official references: https://api.f2pool.com/v2/doc/en.html, https://f2pool.zendesk.com/hc/en-us/articles/18678745644441-Web-request-an-API-token, and https://f2pool.io/mining/support/.
