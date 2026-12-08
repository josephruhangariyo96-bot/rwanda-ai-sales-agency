# Owner Profitability and Revenue Controls

## Status

This document defines the requirements for a future owner-only financial dashboard. It is a design specification, not a statement that revenue has been earned or that a profitability dashboard is already live.

No production database migration, payment flow, customer balance, mining reward, or withdrawal behavior is changed by this document.

## Business rule

Every project operated under Rwanda AI Sales Agency must report its financial activity separately and roll up into one agency-wide owner report. The owner view must distinguish collected cash from submitted payment claims, customer funds, seller funds, commissions payable, refunds, operating costs, and actual agency earnings.

## Project dimensions

Use a controlled project key for each revenue-generating line:

- Rwanda AI Sales Agency core services
- Crypto Harvest Hub
- AI Africa Business Hub
- AI World Studio
- AI Marketplace
- Rwanda Daily Morning

A transaction must belong to exactly one project and one revenue category. Transfers between internal accounts must not be counted as revenue.

## Required financial states

1. **Requested** — an invoice or payment request exists; no revenue is recognized.
2. **Submitted** — a customer says they paid; still not recognized as collected revenue.
3. **Verified / collected** — an authorized admin confirms settlement against the receiving MTN MoMo account or the correct on-chain asset, network, destination and transaction.
4. **Refunded / reversed** — recorded as a separate linked reversal; never silently deleted.
5. **Payable** — money owed to a seller, referral partner, provider, or customer.
6. **Settled** — the payable has actually been paid and has a verified external reference.

Only verified, collected transactions may contribute to collected-revenue reporting. A pending or unverified claim must never increase owner profit.

## Owner dashboard measures

Show these measures by project and for the whole agency, with date filters and currency labels:

- Gross collected revenue
- Refunds and chargebacks
- Net collected revenue
- Seller / partner / referral amounts payable
- Payment processor, network and provider fees
- Direct operating costs
- Net operating contribution
- Amount currently payable to others
- Amount actually settled to others
- Reconciliation exceptions and unmatched transactions

Use the following calculation:

`Net operating contribution = verified collected revenue - refunds - third-party payables earned - payment/provider fees - recorded direct operating costs`

Do not call this accounting profit unless all relevant costs, taxes and liabilities have been recorded and reviewed. Label it **operating contribution (recorded costs only)** when the data is incomplete.

## Owner access and audit controls

- Owner financial views must be server-authorized and unavailable to ordinary customers, sellers and referral partners.
- Never trust client-submitted amounts, status, project keys, exchange rates or transaction references.
- Financial entries must be append-only or corrected with linked reversal/adjustment records; do not overwrite settled history.
- Every verification, rejection, adjustment, refund and settlement must record actor, timestamp, reason and external reference.
- Enforce idempotency for MoMo transaction IDs, blockchain transaction hashes and provider references.
- Use integer minor units or fixed-precision decimal arithmetic; never use floating-point arithmetic for money.
- Store currency and network explicitly. Do not silently convert RWF, USD and USDT.
- FX conversions must record the rate, source and timestamp used.
- Keep customer balances, seller balances, referral commissions, mining telemetry and agency revenue in separate ledgers.
- Mining telemetry, hashrate, simulated rewards and unconfirmed pool observations are not revenue and must never credit the owner's profit.
- Do not count an order as agency revenue merely because it was created. Recognize only the amount actually collected and attributable to the agency under the applicable commercial terms.

## Project-specific revenue rules

- **Agency services:** recognize collected service fees after payment verification; track delivery/refund obligations separately.
- **AI Africa Business Hub:** separate agency service fees from merchant sales and merchant funds. Do not treat merchant gross sales as agency revenue.
- **AI World Studio:** track customer charges separately from AI provider costs and usage credits.
- **AI Marketplace:** separate marketplace commission from seller proceeds. Seller proceeds remain payable liabilities until settled.
- **Crypto Harvest Hub:** separate deposits, user balances, claims, referral commissions, pool telemetry and actual external mining payouts. Deposits are not income; telemetry is not income; no reward is recognized without independently verified settlement and clear contractual ownership.
- **Rwanda Daily Morning:** record subscription or sponsorship income only after the relevant paid subscription or sponsorship workflow is implemented and payment is verified.

## Reconciliation and release gates

Before implementing financial tables or enabling owner withdrawals:

1. Reconcile repository migrations with the actual production migration history and schema.
2. Inspect existing payment, order, referral, withdrawal, audit and role policies for duplication and privilege escalation.
3. Define the chart of accounts and project/category allowlists.
4. Add database constraints, idempotency keys, append-only audit events and owner-only server functions.
5. Add tests for duplicate payments, refunds, partial settlements, currency separation, unauthorized access and ledger reconciliation.
6. Build the owner dashboard from server-computed ledger aggregates, not browser-calculated totals.
7. Run formatting, lint, tests and production build; review the migration plan before any production apply.

## Acceptance criteria

- An unverified payment never appears in collected revenue or owner contribution.
- Deposits and customer/seller funds never inflate agency income.
- The same external transaction cannot be counted twice.
- Every reported figure can be traced to source transactions and audit events.
- Project-level totals reconcile exactly to the agency-wide total.
- Owner-only data cannot be queried by customer or seller accounts.
- Missing cost data is disclosed and the result is not mislabeled as final net profit.
