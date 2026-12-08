# Owner Finance Dashboard — Production Source Inventory

## Purpose and status

This inventory records what the currently connected production schema can and cannot support for the owner profitability dashboard. It is a read-only implementation planning artifact. It does not add tables, change RLS, verify payments, create balances, or alter production data.

Reviewed against the production Supabase schema on 2026-12-08. Re-check the schema and migration history before implementation because production and repository migration histories are not yet reconciled.

## Existing sources observed

### Agency payment requests

The production `public.payment_requests` table currently contains:

- A unique payment reference and customer contact/package fields.
- `amount_usd` as numeric.
- `method`, `crypto_network`, `crypto_tx_hash`, `momo_transaction_id`, and payer MoMo number.
- A payment status enum with `awaiting_payment`, `submitted`, `verified`, and `rejected`.
- `verified_at`, `verified_by`, and timestamps.

The existing admin workflow verifies requests through the database RPC `admin_update_payment_request`. A verified payment request is the strongest currently observed candidate for agency-collected revenue, subject to matching it to actual receiving-account or on-chain settlement evidence.

Limitations:

- There is no project key or revenue-category field on this table.
- There is no explicit paid currency column; the amount is named `amount_usd`, while the payment method can be MoMo or crypto.
- The observed status model has no refund, chargeback, partial-refund, fee, or reversal state.
- A submitted transaction ID/hash is not independent proof of settlement.

Therefore this table alone cannot provide a complete multi-project profitability ledger.

### Customer orders

The production `public.orders` table includes customer/order details, `total_amount`, `currency`, order status, optional `payment_request_id`, and timestamps. `order_items` stores item descriptions, quantities and numeric prices.

Limitations:

- Order status is operational workflow, not proof that money was collected.
- No project attribution, seller ownership, commission, provider fee, refund or settlement ledger fields were observed.
- An order total must not be added to payment-request revenue; that would risk double counting.

Orders may be used for operational reporting and linked to a verified payment request, but not as a separate revenue source without an explicit accounting rule.

### Crypto referral commissions

The production `public.crypto_referral_commissions` table includes referrer/referred user IDs, source provider/event ID, gross verified amount, commission rate and amount, asset, status, evidence URL, verification and payout references/timestamps.

This is a third-party/referral payable source, not automatically agency revenue. Its status and payout evidence must be interpreted under the existing database rules and must not be counted as collected agency cash.

### Roles and access

The production `public.user_roles` table uses the `admin` and `user` roles and has RLS enabled. Existing server-side admin functions call `has_role` before returning admin data or performing admin mutations.

Any future finance endpoint must independently enforce owner/admin authorization on the server. Hiding a tab or relying on browser-side checks is insufficient. Confirm whether the business requires a distinct owner role before implementation; do not silently assume every admin should see financial profitability.

## Required additions before a trustworthy dashboard

1. Define a controlled project registry and explicit project attribution for every recognized financial event.
2. Define the chart of accounts and event categories: agency revenue, seller proceeds payable, referral payable, provider cost, processor/network fee, refund/reversal, operating expense, customer deposit and internal transfer.
3. Define currency semantics and amount precision. Keep RWF, USD and each crypto asset/network separate; store FX rate, source and timestamp for any conversion.
4. Design an append-only ledger with unique external idempotency references and linked reversal/adjustment entries.
5. Specify how verified MTN MoMo and on-chain receipts are reconciled, including partial payments and refunds.
6. Define project-specific ownership rules for AI Africa Business Hub, AI World Studio, AI Marketplace, Crypto Harvest Hub and Rwanda Daily Morning.
7. Reconcile all production migrations and inspect existing RLS policies, RPC grants and callsites before any DDL or policy change.
8. Add server-computed, owner-authorized aggregates and tests for duplicate settlement, unauthorized access, currency separation, refunds, payables and cross-project reconciliation.

## Safe interim reporting

Until the ledger exists, an interim screen may show clearly separated operational counts and verified payment-request totals, labeled as **verified payment requests (USD-denominated records)**. It must not call these values net profit, total agency revenue, or multi-project earnings. Do not infer project attribution from free-text package names.

## Release gate

No production financial migration, payout automation, seller settlement, owner withdrawal, or profit claim is approved by this inventory. Build and test against a reconciled development schema first, then require successful formatting, lint, tests, build, security review and an explicit migration review before production rollout.


## Production security and performance observations

A fresh Supabase Security Advisor and Performance Advisor review was performed on 2026-12-08. These are findings to investigate, not permission to make blind production changes.

### Security observations

- The advisor reports RLS enabled with no policies on `public.crypto_device_pairing_challenges` and `public.crypto_device_pairing_rate_limits`. These tables are intentionally server-managed in the current design; do not add permissive client policies just to silence the informational finding.
- The advisor reports four authenticated-executable SECURITY DEFINER functions: `admin_update_crypto_withdrawal`, `admin_update_payment_request`, `admin_update_referral_commission`, and `create_verified_referral_commission`. Before changing grants, inspect every application and server-function callsite and verify each function's internal authorization checks and fixed search path. A blanket revoke could break legitimate admin workflows.
- Leaked-password protection is reported disabled. Enable it when the available Supabase plan/settings support it; do not treat this warning as a reason to weaken other authentication controls.

### Performance observations

- The advisor again reports three unindexed foreign keys: `crypto_device_pairing_challenges.device_id`, `payment_request_audit_events.payment_request_id`, and `payment_request_audit_events.actor_user_id`.
- The corresponding index migration `20261208070000_index_remaining_foreign_keys.sql` exists in the repository, but a read-only production query did not find any of its three expected indexes. Do not mark this migration as applied or edit migration history manually. Reconcile the full migration history and review the exact SQL before applying it through the normal release process.
- The advisor reports multiple permissive authenticated SELECT policies on `public.crypto_pow_networks`. Review policy intent and query plans before consolidating; preserve public access to verified networks and admin management rights.

The advisor also reports unused indexes. These are informational observations only; do not drop indexes without workload evidence and query-plan review.

## Snapshot boundary

This review is a point-in-time observation of the connected production project. No production SQL, schema migration, RLS policy, grant, payment status, customer balance, referral commission or withdrawal was changed as part of this review.
