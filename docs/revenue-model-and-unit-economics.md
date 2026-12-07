# Crypto Harvest Hub revenue model and unit economics

## Purpose

Build sustainable, transparent revenue from real services and verified mining activity. This document is a product and engineering specification, not a promise of income or investment return.

## Revenue streams (in priority order)

1. **Mining operations revenue** — recognize only payouts actually received from a supported pool/wallet and reconciled against provider records and the blockchain. A pool's estimated/unpaid balance is informational and is not Hub cash or a member withdrawal balance.
2. **Optional service subscriptions** — charge only for clearly described software features (for example, advanced monitoring, export/reporting, or team administration). Show price, billing interval, renewal/cancellation terms, and taxes before purchase. Core account access and earned-balance visibility must not be misrepresented as paid mining.
3. **Disclosed partner referrals** — earn a partner commission only when a real partner confirms an eligible transaction. Disclose the relationship and never imply that signing up or recruiting members creates guaranteed income.
4. **Transparent service fees** — charge a disclosed fee only for a service actually performed, such as an optional payout-processing service where lawful and supported. Show the fee and net amount before confirmation.

## Non-negotiable safeguards

- No guaranteed daily income, fixed returns, or claims that mining is risk-free.
- No member deposits used to pay older members, referral rewards, or operating costs.
- No multi-level recruitment commissions. Any referral reward must be funded by a documented, completed, eligible revenue event and capped by a published schedule.
- No fabricated mining, hashrate, claims, partner conversions, balances, or payout statuses.
- No phone CPU mining marketed as profitable by default. Mobile devices should initially be a monitor/controller; any future on-device compute feature needs battery, thermal, security, consent, and profitability testing.
- Separate company revenue, provider-reported estimates, member pending rewards, verified member liabilities, and paid withdrawals in the ledger.
- Never make a provider estimate withdrawable. A member balance becomes withdrawable only after reconciliation and verification under a separately reviewed payout process.
- Refunds, chargebacks, failed partner events, and reversals must be auditable and must not silently create negative or duplicate credits.

## Unit economics before launch

For each revenue stream, record actual amounts and calculate:

- Gross collected revenue (not estimated revenue).
- Provider/pool fees, payment processing, network fees, refunds, taxes, support, infrastructure, and fraud losses.
- Contribution margin = collected revenue minus directly attributable costs.
- Member liabilities separately from company revenue.
- Payout coverage = liquid funds reserved for verified member withdrawals divided by verified withdrawal liabilities.

Do not enable paid acquisition or scale a stream until the business can show positive or explicitly budgeted contribution margin, reconciled cash, and sufficient payout liquidity. Publish no forecast as a guarantee.

## Required data and controls

- Immutable event IDs for partner conversions and payment events; reject event-ID reuse with a different payload.
- Idempotent crediting and reversal entries in a double-entry or equivalently auditable ledger.
- Store source, event time, received time, currency, gross amount, fees, net amount, verification state, and reconciliation reference.
- Server-side verification only for financial events. Never trust client-submitted amounts or screenshots as proof of payment.
- Admin actions require role checks, reason codes, audit records, and least-privilege service credentials.
- Member-facing statements distinguish pending, observed, verified, available, processing, paid, failed, and reversed.

## Launch gates

Before charging users or enabling withdrawals:
1. Confirm the applicable Rwanda and target-market requirements with qualified legal/compliance advisers, including virtual-asset, money-services, consumer-protection, tax, privacy, and AML/CFT obligations.
2. Publish terms, privacy notice, risk disclosure, fee schedule, refund/cancellation policy, and support contact.
3. Complete provider and payment-partner due diligence and verify that the intended activity is permitted by their terms.
4. Test ledger idempotency, reconciliation, reversal, access control, abuse limits, and withdrawal failure handling in staging.
5. Keep production switches off until an authorized operator approves the launch checklist.

## Initial implementation scope

- Keep the existing observed-only F2Pool telemetry path informational.
- Add no deposits, subscription checkout, referral credit generation, or automatic withdrawals as part of this specification.
- First implement reporting that can distinguish actual company receipts from provider estimates and member liabilities.
- Treat all pricing and referral rates as configuration requiring explicit product, compliance, and operator approval; do not hard-code speculative returns.
