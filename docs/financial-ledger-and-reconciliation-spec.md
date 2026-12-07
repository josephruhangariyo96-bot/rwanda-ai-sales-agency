# Financial ledger and revenue reconciliation specification

## Status and scope

Design specification only. It does not create accounts, accept deposits, collect subscription fees, generate referral commissions, enable withdrawals, or change production balances. Any schema migration or money movement implementation requires a separate reviewed pull request and explicit production approval.

The existing `crypto_reward_ledger` is a member reward-credit ledger. It is not the company's general ledger and must not be presented as proof of company revenue or cash reserves.

## Financial domains that must remain separate

1. **Company receipts** — money actually received by the company from supported partners, customers, or pool payouts.
2. **Provider observations** — hashrate, worker counts, estimated/unpaid provider figures, and other telemetry. These are not cash receipts.
3. **Member reward liabilities** — rewards verified under the claim review process and owed to members.
4. **Member available balances** — verified, posted amounts eligible for withdrawal under the published rules.
5. **Payouts** — member withdrawals that have been submitted, confirmed by a payment provider/blockchain, failed, or reversed.
6. **Company expenses and fees** — hosting, provider fees, network charges, payment processing, refunds, taxes, support, and other costs.

Never combine different assets or currencies into one balance without an explicit exchange transaction, source rate, timestamp, and audit record.

## Proposed append-only journal

For a future migration, use an immutable journal with a transaction header and at least two balanced postings per transaction.

### Transaction header

Suggested fields:
- `id` UUID primary key.
- `event_key` unique idempotency key.
- `event_type` allowlisted type (provider_payout_received, partner_commission_received, subscription_payment_received, operating_expense, member_reward_accrual, member_withdrawal_reserved, member_withdrawal_paid, member_withdrawal_failed, refund, reversal).
- `asset_code` canonical currency/asset.
- `effective_at` source event time; `recorded_at` server receipt time.
- `source_system`, `source_reference`, and safe reconciliation reference.
- `status` limited to draft/posted/reversed; posted transactions are immutable.
- `metadata` allowlisted non-secret metadata only; never store bearer URLs, API keys, private keys, passwords, or full payment credentials.

### Postings

Suggested fields:
- `id` UUID primary key.
- `transaction_id` foreign key.
- `account_code` from a controlled chart of accounts.
- `side` debit or credit.
- `amount` positive fixed-precision numeric.
- `asset_code` matching the transaction asset.
- `member_id` nullable, set only for member-specific liability accounts.
- `created_at` server timestamp.

For each posted transaction and each asset, total debits must equal total credits. Enforce this in a trusted database transaction, not in client code. Do not permit UPDATE/DELETE of posted postings; corrections use a new reversal transaction linked to the original.

## Minimum account groups

- Company cash / custodial funds by asset and payment provider.
- Provider receivable (only where a legally enforceable, reconcilable receivable exists).
- Company operating revenue by source.
- Provider, network, payment-processing, and operating expenses.
- Member pending reward liability.
- Member available reward liability.
- Member withdrawal-in-process liability.
- Refund / chargeback liability.
- Suspense / reconciliation account for unmatched events.

Member liabilities are not company revenue. A provider's unpaid estimate is not company cash and is not member available balance.

## Posting rules and examples

- **Pool payout received:** post only after matching an actual provider payout record and on-chain/payment receipt. Record gross, provider fee, net, asset, transaction reference, and received time. Do not post a provider dashboard estimate as cash.
- **Member reward verified:** post a liability transfer from pending to available only after the separately reviewed verification policy succeeds. Preserve the claim ID and verifier audit reference.
- **Partner commission:** post company revenue only after partner confirmation and receipt/reconciliation; any member referral share is a separate liability posting funded by that eligible event.
- **Subscription:** post only after payment-provider confirmation; account for refunds, chargebacks, taxes, and service period. Do not imply a subscription purchases mining returns.
- **Withdrawal:** reserve the member liability before submission; mark paid only after trusted provider/blockchain confirmation. On failure, release the reservation. A timeout is not proof of payment.
- **Correction:** reverse the original transaction with a new linked event; never edit or delete history.

## Reconciliation and reporting

Daily reconciliation should compare:
- provider payout statements versus actual wallet/payment receipts;
- wallet balances and confirmed transactions versus internal company-cash postings;
- partner conversion statements versus receipts;
- payment-provider settlements versus fees, refunds, and chargebacks;
- member reward liabilities versus reward journal and available balances;
- withdrawal requests versus submitted, confirmed, failed, and reversed payouts.

Reports must show, per asset and reporting period:
- actual gross receipts;
- refunds and chargebacks;
- provider/network/payment fees;
- net company receipts;
- operating expenses;
- company contribution margin;
- member pending, available, and withdrawal-in-process liabilities;
- liquid funds reserved for member liabilities;
- unmatched items and last reconciliation timestamp.

Do not label gross receipts, provider estimates, member liabilities, or total deposits as profit. Contribution margin is not net profit and must be labelled accordingly.

## Access, audit, and privacy

- All postings and balance-affecting operations run server-side under least-privilege service credentials.
- Members can read only their own statements; admins have audited, role-gated access.
- Never accept a client-supplied amount, asset, event status, or payment proof as authoritative.
- Use unique provider event IDs and reject reuse with a different payload.
- Rate-limit ingestion, redact secrets from logs, and alert on reconciliation gaps or unexpected balance changes.
- Keep personal/payment data minimal and define retention and deletion rules consistent with applicable law.

## Acceptance criteria before implementation

- Written chart of accounts and accounting treatment approved by an accountant.
- Event schemas and idempotency/reversal behavior tested against duplicate, out-of-order, failed, and conflicting events.
- Database constraint or deferred transaction check proves every posted transaction balances per asset.
- RLS and service-role permissions independently reviewed; no client write access.
- Reconciliation test fixtures cover provider payout, partner receipt, fee, refund, reward accrual, withdrawal success/failure, and reversal.
- Reports reconcile to journal postings and clearly separate company funds from member liabilities.
- Staging tests pass; no production migration, payments, deposits, or withdrawals are enabled until separately approved.

## Launch and compliance gate

Before processing real customer/member money, obtain qualified advice for Rwanda and each target market on applicable virtual-asset, money-transfer, custody, consumer-protection, tax, privacy, and AML/CFT requirements. Confirm provider/payment-partner permission and publish fees, terms, risk disclosures, complaints handling, refunds, and withdrawal rules.
