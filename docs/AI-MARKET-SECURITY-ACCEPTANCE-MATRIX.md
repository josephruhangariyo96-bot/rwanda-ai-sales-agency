# AI Market security and launch acceptance matrix

## Purpose

This document turns the multi-vendor foundation proposal into verifiable release gates. It is a test plan only: it does not create database objects, enable checkout, or authorize seller payouts.

## Role and capability matrix

| Capability                          | Anonymous | Customer         | Merchant member                     | Admin                                |
| ----------------------------------- | --------- | ---------------- | ----------------------------------- | ------------------------------------ |
| Read active categories/listings     | Yes       | Yes              | Yes                                 | Yes                                  |
| Read draft/rejected listings        | No        | No               | Own merchant only                   | Yes                                  |
| Create/update own customer profile  | No        | Own profile only | Own profile only                    | Support/admin workflow               |
| Apply to become a merchant          | No        | Yes              | Not applicable                      | Review                               |
| Edit merchant public profile        | No        | No               | Own merchant, allowed fields        | Yes                                  |
| Create/edit listings                | No        | No               | Own merchant only                   | Yes                                  |
| Approve/suspend merchant or listing | No        | No               | No                                  | Yes                                  |
| Read customer orders                | No        | Own orders only  | Own merchant fulfilment subset only | Yes                                  |
| Verify customer payment             | No        | No               | No                                  | Trusted admin/server only            |
| Write commission/settlement ledger  | No        | No               | No                                  | Trusted server function only         |
| Request seller payout               | No        | No               | Own merchant only                   | Yes                                  |
| Approve/mark payout paid            | No        | No               | No                                  | Trusted admin workflow only          |
| Read payout destination secrets     | No        | No               | Masked/own only where essential     | Masked by default; restricted review |

Any permission not explicitly granted above is denied. Merchant access must be derived from the trusted merchant-membership table, never from user-editable profile fields or JWT metadata.

## Required automated security tests

### Catalogue and merchant isolation

- Anonymous and customer sessions can read only active listings belonging to approved merchants.
- A merchant member cannot read or change another merchant's private listings, membership, orders, or payout requests.
- A merchant cannot add themselves as an owner, promote their role, change merchant ownership, or approve their own merchant/listings.
- Suspended merchants and paused/rejected listings disappear from public catalogue queries immediately.
- Cross-merchant UUID substitution (IDOR) returns no data and makes no change.

### Order and pricing integrity

- Checkout reloads listing price, currency, availability, and merchant status from the server.
- Tampered client price, fee rate, seller net, merchant ID, or payment status is ignored or rejected.
- Order-item title, SKU, quantity, currency, and price snapshots cannot be edited by the customer or merchant after order creation.
- Legacy agency orders and payment requests continue to work without being reclassified as marketplace transactions.
- A cart with several merchants produces deterministic seller allocations and one clearly linked customer payment request.

### Payment, commission, and refund integrity

- A submitted MTN MoMo transaction reference or USDT transaction hash remains pending until an authorized admin verifies it.
- Duplicate provider callbacks or repeated admin requests with the same idempotency key do not create duplicate ledger entries.
- Currency mismatch, reused provider reference, invalid amount, or payment for a different order is rejected.
- Commission entries are created only after verified payment and are immutable; corrections use compensating entries.
- Full and partial refunds reverse the correct seller payable and platform fee amounts without rewriting the original ledger.
- Concurrent refunds, commission postings, or payout requests cannot make available seller payable negative.

### Payout and audit integrity

- Sellers can request payout only against their own eligible, settled balance.
- Sellers cannot approve, settle, or mark their own payout paid.
- A payout cannot become paid without an authorized reviewer and a verified transaction reference.
- Public API responses and logs never expose full MTN MoMo numbers, bank details, or wallet secrets.
- Every payment verification, refund, commission posting, and payout transition records actor, timestamp, source reference, and idempotency key.
- Unauthorized state transitions and attempts are denied and leave an audit/security event.

## Operational release gates

Before enabling a production phase, record evidence for all of the following:

1. Migration history and SQL contents reconciled against the exact production schema; no migration is replayed merely because its filename is absent.
2. Schema review confirms compatibility with existing `orders`, `order_items`, `payment_requests`, profiles, and admin-role checks.
3. RLS is enabled and tested on every new exposed table; grants and policies are least-privilege.
4. Database constraints, foreign-key indexes, uniqueness/idempotency rules, and status-transition functions are reviewed.
5. Automated tests run against a disposable Supabase project with anonymous, customer, merchant, and admin identities.
6. Backup/restore or forward-recovery procedure is documented and tested before production DDL.
7. Merchant terms, fee disclosure, seller review, prohibited-goods policy, refund/dispute process, support ownership, and manual payout reconciliation are ready.
8. Owner reporting distinguishes verified customer receipts, refunds, platform fees, seller payable liabilities, actual seller payouts, and realized net platform contribution.
9. A rollback/disable switch exists for new marketplace routes and server functions without disrupting legacy agency orders.

## Rollout evidence

| Phase                                 | Required evidence                                                             | Production status                        |
| ------------------------------------- | ----------------------------------------------------------------------------- | ---------------------------------------- |
| A — schema and RLS                    | Reconciled migration inventory, reviewed schema, policy tests, recovery plan  | Blocked pending migration reconciliation |
| B — merchant onboarding and catalogue | Approval workflow, merchant isolation tests, moderation audit                 | Not enabled                              |
| C — checkout and commission           | Server-side pricing, verified payment, idempotent ledger, refund tests        | Not enabled                              |
| D — payouts and owner reporting       | Manual settlement audit, masked destinations, reconciled profitability report | Not enabled                              |
| E — public launch                     | All security tests, operational approvals, monitored pilot                    | Not enabled                              |

## Non-goals

- No claim that payments, revenue, mining rewards, or seller payouts are live.
- No automatic transfer of MTN MoMo or USDT.
- No production DDL or data migration from this test plan.
- No use of gross marketplace sales as the site owner's profit.
