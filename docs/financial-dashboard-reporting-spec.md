# Financial dashboard reporting specification

## Purpose

Define a read-only financial dashboard for Crypto Harvest Hub (CHH). The dashboard must distinguish provider observations, company cash receipts, member reward liabilities, member balances, payouts, and operating expenses. It must never infer cash or member earnings from mining estimates, referral signups, pending claims, or provider unpaid estimates.

## Reporting principles

- Read from the append-only journal and approved source records; never write journal entries from a dashboard query.
- Every displayed amount is grouped by asset and never converted to USD/RWF without an explicitly sourced exchange rate and timestamp.
- Show an explicit empty state when no posted journal transactions exist. Never substitute demo values.
- Keep company-owned and member-controlled accounts separate.
- A provider observation is not a receipt. An unpaid estimate is not cash, revenue, or a member balance.
- Pending claims, unverified provider events, and proposed commissions are excluded from posted totals.
- Reversals are represented by new, balanced journal transactions linked to the original event; historical postings remain immutable.
- Dashboard access is admin-only. Member views, if added later, must expose only the authenticated member's own available liability and settled payouts.

## Required dashboard sections

### 1. Company receipts

Sum posted credits to company cash/receivable asset accounts only when paired with the corresponding recognized revenue or settlement entry. Display asset, amount, source system, source reference, effective date, and reconciliation state. Do not label a provider's pending/unpaid figure as a receipt.

### 2. Member liabilities

Show the balance of member-controlled liability accounts by asset and member. Separate:
- earned and verified rewards;
- approved but unpaid rewards;
- paid/settled rewards;
- reversed or corrected entries.

The member-available amount must be derived from posted journal entries and the explicit account policy, not from raw claim rows.

### 3. Payouts

Show settled payouts only when a posted journal transaction records both the reduction in member liability and the corresponding cash/clearing movement. Keep requested, processing, failed, and paid states separate. A manually entered reference alone is not proof of settlement.

### 4. Operating costs and net operating result

Show expenses from posted expense-account entries. Calculate a net operating result only for a selected period and asset, with a clear formula and without mixing currencies. Do not treat member liabilities as company profit.

### 5. Reconciliation and exceptions

List:
- source events without a matching posted journal transaction;
- duplicate event attempts and conflicts;
- reversals and adjustments;
- transactions missing external evidence;
- mismatches between provider settlement reports and journal totals.

Exceptions are alerts, not automatic credits or payouts.

## Data and query contract

- Source of truth: `crypto_financial_transactions`, `crypto_financial_postings`, and `crypto_financial_accounts`.
- Include only transactions with status `posted`.
- Aggregate debit/credit totals per account, asset, and reporting period.
- Verify each transaction balances per asset before including it; exclude and flag any violation.
- Apply account classification and member ownership rules consistently.
- Do not expose raw postings for other members in any member-facing endpoint.
- Use a dedicated server-side admin authorization check and database-side authorization; never rely on hiding UI tabs.
- Use bounded date ranges, pagination for detail rows, and server-side aggregation for totals.
- Return explicit `as_of` timestamp and selected period with every report.

## Acceptance criteria

1. Empty journal produces zero rows and a clear "No posted financial activity" state.
2. Different assets are never added together.
3. Provider unpaid estimates and observed telemetry do not change receipts, liabilities, or available balances.
4. Pending/unverified claims and referral commissions are excluded.
5. A posted verified reward increases the correct member liability exactly once.
6. A posted payout reduces that liability exactly once and records the matching settlement movement.
7. A reversal is a new balanced transaction; original journal rows remain unchanged.
8. Admin-only access is enforced server-side and in database policy.
9. Member-facing data, if introduced, is restricted to that member.
10. All totals can be traced to transaction IDs and source references.

## Explicitly out of scope

This specification does not create a financial account, credit a balance, verify a provider event, execute a payout, apply a migration, or enable production money movement. Those require separate reviewed implementation and explicit approval.
