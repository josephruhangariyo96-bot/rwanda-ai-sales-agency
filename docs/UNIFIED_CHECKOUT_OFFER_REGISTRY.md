# Unified checkout: offer registry contract

Status: design note only. This document does not change the database or activate any payment flow.

## Current verified behavior

- `/pay` accepts a `plan` key from `PLAN_KEYS` (`starter`, `professional`, `monthly`).
- `paymentCreateSchema` validates the plan key and payment method, but does not accept an offer or order identifier.
- `create_payment_request(p_payload, p_ip_hash)` looks up an active row in `public.pricing_plans` and takes the amount from `price_usd`. The browser does not set the amount.
- Crypto checkout is rejected unless `site_settings.crypto_enabled` is true and the configured wallet matches the TRON address format.
- MoMo and USDT transaction evidence is submitted by the customer and manually reviewed. The admin verification RPC is the privileged state transition and writes an audit event.
- `orders` and `order_items` exist. `orders.payment_request_id` is nullable. The current public payment RPC does not create or link an order.
- The Services page currently creates quote enquiries. This is intentional: those service scopes do not have an authoritative fixed price in the current catalogue.
- AI World Studio content generation and Crypto Harvest education tools are not paid checkout offers. Jobs & Careers is an application form, not a paid service.

## Non-negotiable invariants

1. A browser may submit only stable identifiers, quantity, contact details and payment method. It must never choose price, currency, discount, fee, tax, verified state, entitlement or fulfilment state.
2. Server-side code resolves an active offer and snapshots its price/currency/version into the order/payment record in one transaction.
3. A quote-only service remains on `/contact` until an admin has created an approved, priced offer or quote.
4. No access, listing publication, ad campaign, crypto balance, commission or other paid entitlement is activated until an authorized admin verifies the payment.
5. Payment verification remains admin-only. Transaction references remain unique. Customer screenshots or entered transaction references are evidence, not automatic confirmation.
6. Fulfilment must be idempotent: one verified payment can fulfil its linked order/entitlement at most once. Rejected payments may be resubmitted only through the existing allowed state transition.
7. Admin price changes, offer activation/deactivation, payment verification and fulfilment must be audited.
8. Keep provider credentials and receiving wallet secrets server-side. A public receiving address may be displayed only when admin-configured and format-valid.
9. Do not use this document as authorization to run DDL, apply a migration, deploy, verify a payment or move funds.

## Proposed offer registry (schema design for review)

A future admin-managed `service_offers` table should include:

- `id uuid primary key`
- `offer_key text unique` (stable slug; never recycled for a different product)
- `module_key text` (core, ai_africa, ai_market, ai_world_studio, jobs_careers, crypto_harvest, advertising)
- `title text`, `description text`
- `price_amount numeric(12,2)`, `currency text`
- `billing_mode text` (one_time, monthly, usage_based, quote)
- `active boolean not null default false`
- `version integer not null`
- `created_at/updated_at timestamptz`, plus admin audit metadata

Price and currency should be constrained to non-negative, supported values. Quote and usage-based offers should not be purchasable through the fixed-price checkout until a server-side quote/usage invoice has been approved.

## Payment/order linkage design

When schema changes are authorized and reviewed:

- Add immutable `offer_id`, `offer_key_snapshot`, `offer_version_snapshot`, `currency_snapshot`, `unit_price_snapshot` and optional `order_id` to payment/order records as appropriate.
- Use a single server-side transaction/RPC to validate the active offer, compute totals, create the order and create its payment request. Lock or version-check the offer during price resolution.
- Add a unique fulfilment record keyed by the verified payment/order to prevent duplicate fulfilment.
- Ensure RLS grants customers access only to their own order/payment history and only admin can alter offer prices, verification, fulfilment and sensitive statuses.
- Ensure RPC execute privileges are explicitly revoked from PUBLIC/anon where appropriate and granted only to the required roles.

## UI routing rules

- Fixed-price offers: all module buttons link to `/pay?offer=<stable-offer-key>`.
- Quote-based agency services: remain `/contact?service=<service-key>`.
- Free AI tools, educational Crypto Harvest pages and Jobs & Careers applications must not display a pay button unless an actual paid offer is defined and approved.
- `/pay` must show the authoritative offer name, price, currency and billing mode returned by the server; unknown or inactive offers fail closed with a quote/contact path.
- Keep legacy plan checkout working until a migration and compatibility plan have been reviewed.

## Tests required before enabling

- Unknown and inactive offer keys are rejected.
- Client-supplied amount/currency/discount are ignored or rejected.
- Price changes between page render and submit use the server's current approved offer version, with a clear price-change response where needed.
- Quote/usage offers cannot be purchased as fixed-price offers.
- Invalid or disabled USDT wallet blocks crypto checkout.
- Duplicate MoMo transaction IDs and crypto hashes are rejected.
- Cross-customer order/payment lookup is denied.
- Rejected payments can resubmit evidence without losing audit history.
- Only admin can verify payments or change offers.
- Repeated verification/fulfilment cannot double grant service, commission or crypto credits.
- Existing `starter`, `professional`, `monthly` checkout compatibility is covered.

## Rollout checklist

- [ ] Confirm current production schema and generated types against the migration history.
- [ ] Review and approve schema design and data backfill plan.
- [ ] Implement and test the migration on a non-production branch.
- [ ] Implement transactional server RPC and admin offer management.
- [ ] Wire fixed-price module CTAs only after offers are configured.
- [ ] Run formatting, lint, unit tests, build and security review.
- [ ] Explicitly approve production migration and deployment.
- [ ] Smoke-test checkout without submitting real payment or granting entitlements.
