# Mining provider onboarding — sandbox first

Last reviewed: 2026-12-28. This document is an engineering and due-diligence checklist, not an endorsement of any supplier.

## Current approved candidate list

The only provider candidates currently selected for Crypto Harvest Hub are:

- BitFuFu — https://www.bitfufu.com/
- Bitdeer — https://www.bitdeer.com/
- NiceHash — https://www.nicehash.com/
- Mining Rig Rentals — https://www.miningrigrentals.com/

These are candidates only. None must be represented as an active or verified agency integration until the relevant account, product, API access, contract, eligibility and payout flow have been tested with evidence.

ViaBTC, F2Pool and AntPool are retired from the current provider selection and must not be described as active integrations. Do not add HashStrike or another supplier without a new explicit owner decision and review.

The agency has no verified rental contract, connected provider worker, independently verified hashrate delivery or supplier payout evidence in the current release gate. Do not assume the owner or members already hold provider accounts.

## Provider model and Rwanda eligibility

Before implementation, document the chosen operating model:

1. Member-owned contract: each member independently opens and funds their own eligible provider account, then links it using a provider-supported, least-privilege mechanism; or
2. Agency-managed hashrate: the agency purchases capacity and allocates it to members, which requires separate legal, accounting, custody, consumer-protection and explicit spending approvals.

Do not silently choose between these models. The member-owned model is the safer initial architecture to evaluate because it avoids the agency taking custody of member funds or purchasing contracts on their behalf, but provider terms and actual API capabilities must support it.

For every candidate, obtain written confirmation that Rwanda-based customers and the proposed use are eligible. A country not appearing on a restricted-country list is not proof of eligibility. Confirm KYC/AML requirements, supported payout countries and currencies, minimum withdrawals, fees, payout timing, contract cancellation/refund terms, and whether an API is available to the relevant account tier.

## Due diligence before credentials or purchases

1. Verify the legal entity, registration jurisdiction, beneficial ownership, operating address and support contacts independently.
2. Obtain written confirmation of Rwanda eligibility and the proposed business model.
3. Verify product type: hosted mining contract, hashpower marketplace, or rig-rental marketplace. These are not interchangeable.
4. Confirm actual algorithm/coin support, capacity, delivery telemetry provenance, uptime history and independent customer references.
5. Confirm exact pricing, fees, quote expiry, minimum/maximum order, duration, cancellation rules, refund currency and dispute process.
6. Review terms of service, privacy, security, incident response, data retention and API-key revocation policies.
7. Assess whether the arrangement creates licensing, consumer-protection, tax or crypto-service obligations in Rwanda.
8. Require a human reviewer to approve each supplier. HTTPS, a working API, marketplace listings or marketing claims do not establish trust.

## Implementation stages

### Stage 0 — public discovery only

- Use official public information only; do not imply a provider API exists until its official documentation confirms it.
- Display the provider, product type, source URL, review date and an explicit "candidate — not connected" warning.
- Do not show projected mining income or claim profitability.
- Do not collect member money, reserve capacity or create provider orders.

### Stage 1 — read-only integration sandbox

- Obtain provider-issued sandbox/test credentials only where the provider officially supports them.
- Store credentials only as server-side Vercel secrets. Never expose them to the browser, logs, Supabase rows, GitHub or chat.
- Use least-privilege read scopes where available; document when a provider offers no sandbox or read-only scope.
- Test status, account, listings, quote, contract/history and payout-read endpoints only when documented by that provider.
- Validate response schemas, stale data, invalid identifiers, rate limits, timeouts and provider outage handling.
- Use fixtures in CI; never use live credentials in CI.

### Stage 2 — non-spending sandbox tests

- Use only official sandbox/test credentials and documented dry-run endpoints, if provided.
- Do not assume a parameter such as `dry_run` exists unless the provider documents and confirms it.
- Prove that a test request cannot reserve capacity, create a live order or spend funds.
- Enforce server-generated unique references and idempotency guards.
- Do not send real member payout addresses or pool credentials in sandbox tests.

### Stage 3 — limited live pilot (separate approval required)

- Start only after due diligence and sandbox gates pass and the owner explicitly approves the exact provider, product, spend cap and operating model.
- No automatic rental purchases, recurring orders or user-triggered live spending.
- Never use member deposits for an owner-funded pilot.
- Verify delivered hashrate independently using provider telemetry and pool-side observations.
- Stop new orders automatically if delivery falls below the agreed threshold, status becomes stale, pricing changes, or reconciliation fails.
- Require human approval before any member rollout.

## Agency accounting and member safety

- A quote, listing, hashrate estimate, order, provider balance or testnet reward is not mining profit.
- Record rental/contract costs as actual costs and match them to unique order references and invoices/receipts.
- Pool estimates are not spendable rewards. Member credit requires independently verified realized net profit after contract/rental, pool, network and other costs.
- Apply commissions only to verified realized net profit: no eligible referrer = owner 20%, member 80%; eligible referrer = owner 15%, referrer 5%, member 80%.
- Never charge commission on deposits, principal, transfers, estimates, testnet points or failed/refunded orders.
- Never guarantee returns. Hashrate delivery does not guarantee block rewards or profit.
- Keep owner mining, member contracts, provider telemetry and wallet ledgers isolated.

## Acceptance tests

- Provider eligibility, product type, terms, supported coins/algorithms and payout rules are documented from official sources.
- No candidate appears as connected or active without successful account authorization and verified telemetry.
- Test credentials cannot create paid orders or spend funds.
- Duplicate references are blocked; prices cannot exceed a server-verified quote and approved cap.
- Non-admin users cannot manage provider credentials or submit agency-funded purchase requests.
- Members cannot see another member's provider orders, credentials or payout destinations.
- Secrets never enter browser responses, client logs, Supabase metadata or CI artifacts.
- Rental/contract order, actual invoice, delivered hashrate samples, pool-side observations and settlement records reconcile.
- No wallet credit is created from quotes, orders, telemetry or estimated rewards; only verified net profit can enter settlement.
- Timeouts, partial delivery, refunds, provider outage and duplicate callbacks fail closed.
- Rwanda eligibility and the selected member/agency operating model are approved before live orders.

## Release gate

Until all gates pass, each provider status must remain `CANDIDATE_UNVERIFIED` or `SANDBOX_ONLY`. Live purchase and payout operations must remain disabled. This onboarding document does not authorize production migrations, secret changes, provider purchases, member charges or wallet operations.
