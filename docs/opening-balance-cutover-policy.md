# Opening balance and liability migration policy

## Purpose and status

This document defines the control process required before the financial dashboard can be treated as a complete view of member liabilities. It is a specification only. It does not create balances, post journal entries, alter claims, enable deposits, or enable withdrawals.

## Required source-of-truth reconciliation

Opening balances must be established independently for each supported asset. Never combine or convert assets as part of opening-balance import.

For each member and asset, reconcile at a single documented cut-off timestamp:

- pending reward balance, supported by the existing reward ledger and eligible claim state;
- available reward balance, supported by the existing member balance/ledger and completed verification history;
- withdrawal-in-process balance, supported by withdrawal requests and provider/network submission status;
- completed payouts, supported by provider settlement evidence or confirmed on-chain transaction evidence;
- reversals, failed payouts, refunds, chargebacks, and manual corrections, each linked to an auditable source record.

A dashboard estimate, provider unpaid amount, hashrate, screenshot alone, or member-entered reference is not sufficient proof of cash receipt or a payable balance.

## Import controls

1. Freeze balance-affecting administrative operations for the affected asset during the cut-over window, or record and replay every concurrent event using stable event IDs.
2. Export source records with a cut-off timestamp and immutable file hash. Restrict access to the export and redact unnecessary personal data.
3. Reconcile totals per asset and per member. Investigate every difference; do not plug unexplained differences into a member's available balance.
4. Prepare a reviewed import manifest containing the asset, member identifier, balance category, exact amount, source record IDs, cut-off time, evidence references, preparer, and independent approver.
5. Validate non-negative amounts, asset precision, duplicate IDs, missing members, orphan claims, pending withdrawals, and duplicate payout references.
6. Require maker-checker approval from two authorized people who did not prepare the same entry.
7. Post one idempotent opening transaction per asset and cut-off batch using a dedicated allowlisted event type and a stable batch key. Each posting must be balanced, and member liability postings must carry the correct member ID.
8. Re-run reconciliation after posting. Compare pre-import source totals, journal totals, and member-visible balances; archive the signed reconciliation report.
9. Keep the import reversible through a new linked reversal transaction. Never edit or delete posted journal entries.

## Accounting treatment

- Opening pending rewards credit the member pending liability account and debit an approved opening-equity/transition account.
- Opening available rewards credit the member available liability account and debit an approved opening-equity/transition account.
- Opening withdrawals in process credit the withdrawal liability account and debit an approved transition account.
- The transition account and its treatment must be approved by a qualified accountant before any real posting. Do not use company cash, revenue, or provider receivable as a balancing plug without independent evidence.
- Opening balances are not new company revenue, new mining rewards, or new cash receipts.

## Cut-over acceptance checklist

- [ ] Chart of accounts and transition-account treatment approved by an accountant.
- [ ] Cut-off timestamp and freeze/replay procedure approved.
- [ ] Source exports hashed and stored with restricted access.
- [ ] Member-by-member, asset-by-asset reconciliation completed.
- [ ] All exceptions resolved or explicitly excluded with documented approval.
- [ ] Duplicate, precision, missing-member, and idempotency tests pass.
- [ ] Two-person approval recorded.
- [ ] Staging import and reversal rehearsal completed.
- [ ] Post-import reconciliation matches source records exactly.
- [ ] Member statements and admin dashboard independently checked.
- [ ] Rwanda and target-market legal, tax, privacy, AML/CFT, and payment-provider requirements reviewed before handling real funds.

## Hard stop conditions

Do not import or expose balances as withdrawable if any source total is unexplained, a payout is unconfirmed, a member mapping is ambiguous, the cut-off cannot be established, the same event may be imported twice, or independent approval is missing. Do not apply the migration or run an import in production without explicit project-owner approval.
