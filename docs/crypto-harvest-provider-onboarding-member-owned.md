# Crypto Harvest Hub — provider onboarding (member-owned model)

Last reviewed: 2026-12-28. This is an engineering and due-diligence checklist, not an endorsement of any supplier or proof of an active integration.

## Owner-approved operating model

**Model A is selected.** Each member independently opens and controls their own eligible provider account, completes the provider's identity and eligibility checks, and purchases their own contract or hashrate directly from that provider. A member may link their own provider account to Crypto Harvest Hub only through a documented, least-privilege, server-side integration that supports member-level ownership.

The agency does not centrally purchase hashrate, allocate pooled contracts, spend member deposits on provider orders, or hold provider credentials on a member's behalf. Members must see only their own provider account, orders, telemetry, and payout records.

## Selected provider candidates

Only these four candidates are retained:

- BitFuFu — https://www.bitfufu.com/
- Bitdeer — https://www.bitdeer.com/
- NiceHash — https://www.nicehash.com/
- Mining Rig Rentals — https://www.miningrigrentals.com/

They are **candidates only**, not connected, active, approved, or verified integrations. Provider products differ (hosted contracts, hashpower marketplaces, and rig-rental marketplaces are not interchangeable). Do not claim that an account link, API, hashrate delivery, reward, or payout works until it has been tested and independently evidenced.

ViaBTC, F2Pool, and AntPool are retired from the selected provider list and must not be reintroduced by UI, tests, docs, or configuration without a new explicit owner decision.

## Rwanda eligibility and commercial due diligence

For each provider and product, obtain written confirmation that Rwanda-based members are eligible for the proposed use. A country not appearing on a restricted-country list is not proof of eligibility. Verify:

1. Legal entity, registration jurisdiction, beneficial ownership, operating address, and support channels.
2. Rwanda availability, KYC/AML requirements, supported payout countries/currencies, and account-tier restrictions.
3. Product type, algorithm/coin support, contract duration, capacity, delivery telemetry, and pool compatibility.
4. Full pricing, fees, minimums, quote expiry, cancellation/refund rules, payout thresholds, timing, and dispute process.
5. Official API documentation, supported OAuth/token mechanism, scopes, account ownership model, rate limits, and key revocation.
6. Applicable Rwanda legal, tax, consumer-protection, and crypto-service obligations.

Do not treat marketing claims, HTTPS, a public API endpoint, or an available marketplace listing as proof of supplier trust or mining profitability.

## Secure member account linking

- Use only an official provider-supported authorization flow and documented scopes. Prefer OAuth or short-lived, revocable, least-privilege tokens where available.
- If a provider requires API keys, collect them only through an authenticated server-side flow. Never ask members to paste secrets into chat, issue comments, support tickets, browser logs, or source code.
- Store secrets only in an approved secret manager with encryption, access controls, rotation, and revocation. Never expose provider credentials in browser bundles, API responses, telemetry payloads, analytics, GitHub, or client logs.
- Bind every provider connection and order to the authenticated member's immutable user ID on the server. Ignore client-supplied owner IDs and verify ownership on every read and write.
- Enforce RLS and server-side authorization so members cannot read or change another member's credentials, provider orders, payout destinations, or telemetry.
- Provide disconnect/revoke controls, last-verified status, permission scopes, and clear stale/failed connection states.
- If a provider does not support safe member-level linking, show it as candidate-only; do not simulate a connection or request unsupported credentials.

## Implementation stages

### Stage 0 — public discovery only

Show official provider links and product descriptions with a clear "candidate — not connected" state. Do not collect member money, create orders, reserve capacity, promise returns, or display projected earnings.

### Stage 1 — read-only integration sandbox

Proceed only where the provider officially documents a sandbox or safe read-only API. Use test credentials and fixtures; validate account ownership, response schemas, stale data, invalid IDs, rate limits, timeouts, and outage behavior. Keep all secrets server-side.

### Stage 2 — non-spending tests

Use only documented dry-run or sandbox endpoints. Prove that test requests cannot create live orders, reserve capacity, or spend funds. Do not invent a `dry_run` parameter. Require server-generated unique references and idempotency controls.

### Stage 3 — member-funded live pilot (separate explicit approval)

A live pilot requires written Rwanda eligibility, due diligence, verified member ownership, exact product terms and total costs, sandbox results, a spend limit selected by the member directly with the provider, and explicit approval for the specific integration. The agency must not place or fund provider orders for members. No automatic recurring purchases or member-wallet debits.

## Rewards, ledger, and commissions

A quote, listing, order, provider balance, hashrate estimate, pool estimate, or testnet reward is not realized mining profit. A wallet credit requires independently verified rewards actually received, less verified contract/rental, pool, network, and other attributable costs.

Apply the owner's commission rules **only to independently verified realized net mining profit**:

- No eligible referrer: owner/platform 20%; member 80%.
- Eligible referrer: owner/platform 15%; referrer 5%; member 80%.

Never charge commission on deposits, principal, transfers, pending or unverified rewards, estimates, testnet points, or failed/refunded orders. Preserve settlement-time allocation: once a verified net-profit settlement allocates shares, a later member withdrawal reserves only the member's already-allocated share and must not calculate a second commission.

Keep owner personal mining, member-owned provider contracts, provider telemetry, and member wallet ledgers isolated. Never guarantee returns.

## Acceptance and release gates

- Provider eligibility, terms, product type, payout rules, and official API capabilities are evidenced for Rwanda.
- The member owns the linked provider account and the provider confirms the authorization method and scopes.
- Each member can access only their own provider connection, orders, telemetry, and payout records; cross-member access tests deny access.
- Secrets never enter browser responses, client logs, database metadata, GitHub, or CI artifacts.
- Test credentials cannot create paid orders or spend funds.
- Duplicate requests and replayed callbacks are blocked; provider data is freshness-checked and reconciled.
- No wallet credit is created from quotes, orders, telemetry, hashrate, or estimated rewards.
- Only independently verified realized net profit is settled, with the exact owner/referrer/member split above.
- Timeouts, partial delivery, refunds, provider outages, duplicate events, and stale data fail closed.
- The live provider connection remains disabled until the relevant acceptance tests and independent payout evidence pass.

Until all gates pass, each provider status must remain `CANDIDATE_UNVERIFIED` or `SANDBOX_ONLY`. This document does not authorize production migrations, secret changes, provider purchases, member charges, wallet operations, or payouts.
