# AI Market multi-vendor marketplace foundation

## Status and scope

This is an implementation design, not a live marketplace release. The current `/ai-market` page is a curated agency-services catalogue. Production currently has generic `orders`, `order_items`, and `payment_requests`, but no merchant, listing, seller-settlement, or platform-commission model.

The first delivery should add a controlled multi-vendor foundation while preserving existing agency enquiries and manual MTN MoMo / USDT payment review. Do not enable seller onboarding, seller payouts, or multi-vendor checkout until the schema, RLS, server-side order creation, payment reconciliation, and admin review have passed tests.

## Proposed data model

1. `marketplace_merchants`
   - UUID primary key; `owner_user_id`; public display name and slug; description; country; status (`pending`, `approved`, `suspended`, `rejected`); timestamps.
   - Unique normalized slug. A user may own multiple stores only if the product policy explicitly allows it.
   - Only admins approve/suspend merchants. Public visitors can discover approved merchants only.

2. `marketplace_merchant_members`
   - `merchant_id`, `user_id`, role (`owner`, `manager`, `catalog_editor`), status, timestamps.
   - Unique (merchant_id, user_id). Only an existing owner/admin may invite or change membership; prevent self-promotion.

3. `marketplace_categories`
   - Stable slug, localized labels, optional parent, active flag, sort order.
   - Public read for active categories; admin writes.

4. `marketplace_listings`
   - Merchant and category foreign keys; slug; title/description; listing type; status (`draft`, `pending_review`, `active`, `paused`, `rejected`); currency; integer minor-unit price; inventory/availability fields; media references; timestamps.
   - Store money as integer minor units with an explicit currency; never use floating point for financial calculations.
   - Public reads only active listings from approved merchants. Merchant members may manage only listings belonging to their merchant; approval/publishing rules remain admin-controlled.

5. `marketplace_order_items`
   - Link to existing `orders`, `order_items`, `marketplace_listings`, and the merchant. Store immutable title, SKU, quantity, currency, unit amount, line amount, platform-fee amount, seller-net amount, and fee-rule version snapshots.
   - Snapshot values must be created server-side from the approved listing and fee configuration. Clients must never submit authoritative prices, fee rates, seller net, or payment status.
   - Existing generic order/order-item flows must remain compatible. Do not retrofit every legacy order as a marketplace order.

6. `marketplace_commission_ledger`
   - Append-only financial entries tied to marketplace order item and merchant: gross amount, platform fee, seller net, currency, entry type, source reference, idempotency key, created time.
   - Corrections use compensating entries; never silently edit or delete settled ledger entries.
   - Owner profit dashboard totals only verified/settled entries, less refunds, reversals, and actual seller settlements. Pending orders and unverified payment requests are not revenue.

7. `marketplace_seller_payout_requests`
   - Merchant, requested amount/currency, payout method, masked destination details, status (`requested`, `under_review`, `approved`, `paid`, `rejected`), admin reviewer, transaction reference, audit timestamps.
   - Manual settlement only at launch. Mark as paid only after an admin records a verified provider/bank/mobile-money transaction reference. Never auto-transfer funds or expose secrets.

8. `marketplace_financial_events` (or a shared immutable audit table)
   - Record actor, action, entity, before/after status, source reference, idempotency key, and timestamp for payment verification, refunds, commission posting, and payout decisions. Restrict writes to trusted server/admin paths.

## Authorization and RLS

- Enable RLS on every new table in the exposed `public` schema.
- Anonymous users: read active categories and active listings from approved merchants only; no writes.
- Authenticated customers: same public catalogue; read only their own orders and associated items, following the existing customer-order ownership model.
- Merchant members: read/manage only their own merchant profile, listings, and permitted order-item fulfilment fields. Membership checks must use a trusted membership relation, not user-editable JWT metadata.
- Admins: manage merchant approval, category configuration, listing moderation, fee configuration, dispute resolution, and payout review using the existing trusted `has_role(auth.uid(), 'admin')` pattern.
- Financial ledger, payment verification, payout state transitions, and price snapshots must not be directly writable by customer or seller clients. Use narrowly scoped server-side functions/RPCs with authorization checks, fixed search paths, validation, and idempotency.
- Avoid broad `authenticated` policies. For UPDATE, include both `USING` and `WITH CHECK` and prevent ownership reassignment.

## Checkout and money-flow invariants

1. Server fetches active listing prices and merchant status; client-supplied prices are ignored.
2. A cart may contain several merchants, but a single customer payment is recorded once against the parent order. Seller sub-ledger allocations are deterministic snapshots.
3. Payment request starts pending. Manual MTN MoMo / USDT verification remains admin-reviewed. A user-submitted transaction ID/hash is evidence, not proof of payment.
4. Post commissions and seller payable balances only after payment is verified; use an idempotency key to prevent duplicate posting.
5. Refunds/reversals create compensating ledger entries and reduce seller payable/platform revenue consistently.
6. Seller payouts remain manual and admin-reviewed until a regulated, supported payout provider is integrated and tested.
7. Keep agency service enquiries and existing generic orders working independently.

## Owner profitability reporting

Provide separate measures: gross verified marketplace sales, platform fees earned, refunds/reversals, seller payouts actually paid, outstanding seller payable, and net platform contribution. Do not label gross marketplace volume as owner profit. Exclude pending, rejected, duplicate, or unverified payment requests.

## Rollout sequence and acceptance criteria

- Phase A: migration inventory reconciliation; schema review; create tables/indexes/check constraints; enable RLS; add policy tests.
- Phase B: merchant application and admin approval; merchant storefront; listing CRUD and moderation; public catalogue.
- Phase C: server-authoritative cart/checkout and parent-order integration; payment-request linkage; idempotent commission ledger.
- Phase D: admin settlement console, seller payout requests, audit trail, and owner profitability reporting.
- Phase E: enable production only after tests cover anonymous/customer/seller/admin access, cross-merchant IDOR attempts, price tampering, duplicate payment callbacks, partial refunds, currency mismatch, and payout status tampering.

Before any production DDL, compare every repository migration filename/version with the exact production migration history and resolve missing or divergent migrations. This proposal intentionally does not apply migrations or alter production data.
