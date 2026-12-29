<!-- prettier-ignore-start -->

# Crypto Harvest Hub — provider onboarding (member-owned model)

Last reviewed: 2026-12-29. This is an engineering and due-diligence checklist, not an endorsement of any supplier or proof of an active integration.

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

Legacy pool/provider integrations are removed from the selected provider list and must not be reintroduced by UI, tests, documentation, or configuration.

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

## Provider-specific evidence review — 2026-12-29

This review records what official public provider material does and does not establish. It does not establish that a Rwanda resident has passed KYC or can purchase a particular product. Obtain written confirmation from each provider for the exact product, country, payout route, and account type before enabling a live connection.

### BitFuFu

- Official restricted-country guidance lists restrictions for cloud hashrate and other services; Rwanda is not named in the published list reviewed on 2026-12-29.
- BitFuFu also states that restricted-person scope is not exhaustive and includes internal compliance and sanctions restrictions.
- Individual KYC is required; unverified accounts cannot trade. KYC may require government ID and recent proof of address.
- Result: retain as `CANDIDATE_UNVERIFIED`. Absence from a published restricted list is not written Rwanda approval.

Official references:
- https://help.bitfufu.com/en/article/which-country-users-are-currently-not-supported-1pw3jbb/
- https://help.bitfufu.com/en/article/kyc-levels-and-benefits-qr1osl/
- https://help.bitfufu.com/en/article/how-to-complete-the-kyc-verification-1gdo5s5/

### Bitdeer

- Official restricted-person guidance says its lists are non-exhaustive and that restrictions vary by product; cloud-mining availability is subject to additional regional restrictions and compliance review.
- The public material reviewed does not positively confirm Rwanda eligibility for a specific cloud-hashrate product or payout method.
- Result: retain as `CANDIDATE_UNVERIFIED`; request written confirmation for Rwanda, product, KYC, and payout eligibility.

Official reference:
- https://bitdeersupport.zendesk.com/hc/en-us/articles/4407184504077-Who-can-t-use-our-service-at-the-moment

### NiceHash

- Official API documentation provides a TEST environment on testnet and a separate PRODUCTION API domain. Testnet orders and balances are not real mining or withdrawable income.
- API keys have granular permissions, including separate permissions for viewing wallet data, placing hashpower orders, managing pools/rigs, and withdrawals. Start with read-only permissions only; never request withdrawal or order-placement permissions for an initial integration.
- NiceHash states KYC is mandatory for users, and its cloud-mining terms require KYC and enabled 2FA for VMM. Product availability, Rwanda eligibility, and the member's ability to receive payouts still require direct confirmation.
- Result: retain as `SANDBOX_ONLY` for a documented testnet/read-only technical evaluation, and `CANDIDATE_UNVERIFIED` for production. Do not represent testnet activity as income.

Official references:
- https://www.nicehash.com/docs/
- https://www.nicehash.com/support/general-help/kyc/what-is-kyc
- https://www.nicehash.com/legal-privacy/terms

### Mining Rig Rentals

- Official API documentation exists, but its published reseller/broker policies make the account holder the renter/reseller of record, place customer payment and legal responsibilities on that business, and prohibit using MRR as a pass-through payment processor or withdrawing to third-party/fourth-party wallets.
- This reseller structure is not equivalent to each member independently owning and funding their own provider account. Do not use one agency account to pool member funds, create member balances backed by the agency account, or distribute MRR withdrawals to members.
- Result: keep `CANDIDATE_UNVERIFIED` and do not integrate a reseller/agency-mediated flow. A member's own direct account may be considered only after MRR confirms the exact member-owned use case and payout arrangement in writing.

Official references:
- https://www.miningrigrentals.com/helpcenter/User-Account/117
- https://www.miningrigrentals.com/helpcenter/User-Account/123
- https://www.miningrigrentals.com/apidocv2

### Release decision

No provider is approved for live Rwanda member mining or agency-mediated payouts by this public-source review. Continue only with public discovery and safe read-only/testnet evaluation. Production activation requires written provider confirmation, secure member-owned authorization, Rwanda legal review, end-to-end ownership/isolation tests, authenticated reward events, and independent payout reconciliation.

<!-- prettier-ignore-end -->
