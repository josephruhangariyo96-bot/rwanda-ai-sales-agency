# Hashrate rental provider onboarding — sandbox first

Last reviewed: 2026-12-27. This document is an engineering and due-diligence checklist, not an endorsement of a rental supplier.

## Current state

- The owner has F2Pool, ViaBTC and AntPool accounts.
- The selected hashrate source is rental; no rental supplier has been approved yet.
- The agency has no verified rental contract or supplier payout evidence.
- HashStrike publishes a Partner API with test keys and dry-run support. Treat it only as an unverified candidate until the business, ownership, capacity, legal eligibility, pricing and delivery history are independently checked.
- No live API key, prepaid balance, rental order, customer charge or member mining entitlement is authorized by this document.

## Candidate API reference

Official provider documentation: https://hashstrike.mineshop.eu/index.php/developers

The published documentation describes:

- Public GET endpoints for service status, available listings, listing details and quotes.
- Authenticated account, balance and rental-history reads.
- Test keys that do not rent or spend.
- A `dry_run: true` option on rental creation that checks a proposed order without reserving or paying.
- Live rentals paid in full from the provider's prepaid balance; started rentals cannot be cancelled.
- Provider statements about delivery tracking and refunds for undelivered hashrate.

These are supplier statements, not independently verified facts. Obtain written answers and independent evidence before production use.

## Due diligence before even sandbox credentials are requested

1. Verify the legal entity, registration jurisdiction, beneficial ownership, operating address and support contacts independently.
2. Obtain written confirmation that Rwanda-based customers and the proposed business model are accepted.
3. Verify actual SHA-256 capacity, seller/rig ownership or contractual control, delivery telemetry provenance, uptime history and independent customer references.
4. Confirm exact pricing, BTC funding path, fees, quote expiry, minimum/maximum rental, geographic restrictions, cancellation rules, refund currency and dispute process.
5. Confirm the supplier's AML/sanctions controls and whether the arrangement creates licensing, consumer-protection, tax or crypto-service obligations in Rwanda.
6. Review the supplier's privacy, security, incident response, retention and API-key revocation policies.
7. Have a human reviewer approve the supplier. Do not infer trust from HTTPS, a working API, marketplace listings or marketing claims.

## Implementation stages

### Stage 0 — public discovery only

- Query public status and listing endpoints without credentials.
- Escape all seller-controlled listing titles and text before rendering.
- Display listing age, source, quote timestamp and a clear "unverified supplier" warning.
- Do not show projected mining income or claim profitability.
- Do not collect member money or reserve capacity.

### Stage 1 — test-key read-only sandbox

- Store a provider-issued test key only as a server-side Vercel secret.
- Confirm the key has only the `read` scope; never expose it to the browser, logs, Supabase, GitHub or chat.
- Test status, listings, details, quote, balance and rental-history reads.
- Validate response schemas, stale data, invalid listing IDs, rate limits, timeout and provider outage handling.
- Use fixtures in CI; never use live credentials in CI.

### Stage 2 — sandbox dry-run

- Use a test key and `dry_run: true` only.
- Enforce a server-generated unique order reference and idempotency guard.
- Validate the selected listing, coin, algorithm, payout destination, pool destination, duration, quantity and maximum total price.
- Require a human admin to review the exact quote and provider response.
- Prove from provider documentation and test behavior that the request cannot reserve capacity or spend funds.
- Do not send a real member address or real pool credentials in sandbox tests.

### Stage 3 — limited live pilot (separate approval required)

- Only after due diligence and sandbox gates pass.
- Keep live rental API scope separate from read scope; require explicit admin approval and a strict spend cap.
- No automatic rental purchases, recurring orders or user-triggered live spending.
- Use an owner-funded pilot with a small pre-approved cap; do not use member deposits.
- Verify delivered hashrate independently using provider telemetry and pool-side observations.
- Stop new orders automatically if delivery falls below the agreed threshold, status becomes stale, pricing changes, or reconciliation fails.
- Human approval required before any member rollout.

## Agency accounting and member safety

- A quote, listing, hashrate estimate, rental order or provider balance is not mining profit.
- Rental costs must be recorded as actual costs and matched to a unique order reference and invoice/receipt.
- Pool estimates are not spendable rewards. Member credit requires independently verified realized net profit after rental, pool, network and other costs.
- Preserve the agreed commission rules only on verified realized net profit: no eligible referrer = owner 20%, member 80%; eligible referrer = owner 15%, referrer 5%, member 80%.
- Never charge commission on deposits, principal, transfers, estimates, testnet points or failed/refunded rentals.
- Never make a return guarantee. SHA-256 hashrate delivery is not a guarantee of block rewards or profit.
- Keep owner mining, member contracts, provider telemetry and wallet ledgers isolated.

## Acceptance tests

- Public endpoints: schema validation, seller text escaping, listing unavailable, stale quote and supplier outage.
- Test key: read-only scope and no spend side effects.
- Dry run: no reservation, no charge, no persisted member order, duplicate reference blocked.
- Price integrity: reject any total above the server-verified quote and approved cap.
- Destination validation: accept only supported coin/address/pool combinations; reject malformed or unauthorized pool endpoints.
- Security: non-admin cannot manage credentials or submit rental requests; member cannot see another member's orders; secrets never enter browser responses or logs.
- Reconciliation: rental order, actual invoice, delivered hashrate samples, pool-side observations and settlement records match.
- Accounting: no wallet credit from quote, order, telemetry or estimated rewards; only verified net profit can enter settlement.
- Failure mode: timeout, partial delivery, refund, provider outage and duplicate callbacks fail closed.
- Legal/compliance: documented approval for Rwanda before live orders.

## Release gate

Until all gates pass, the provider status must remain `CANDIDATE_UNVERIFIED` or `SANDBOX_ONLY`. Live rental endpoints must be disabled. No production deployment, schema migration, secret rotation, payment, rental or wallet operation is included in the onboarding work.
