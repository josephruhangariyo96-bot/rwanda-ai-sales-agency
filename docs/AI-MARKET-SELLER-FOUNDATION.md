# AI Market: seller and catalogue foundation

## Scope

This is the implementation contract for the next AI Market backend slice. The current `/ai-market` page is an agency-managed service catalogue. It must not be described as an operational multi-vendor marketplace until seller onboarding, persistent listings, seller-scoped access, enquiry/order handling, and payment review are implemented and tested.

This document is intentionally not a database migration. The repository's migration source reconciliation is still pending; do not apply schema changes to production or create a new deployable migration until the restored migration history has been reviewed against the 68 migrations already recorded by Supabase.

## Roles and ownership

- **Buyer:** can browse active products and submit an enquiry. A signed-in buyer can see their own enquiries; guest enquiry support, if added, must use a server-side public submission function with validation and rate limiting.
- **Seller applicant:** can create one seller application for their authenticated user. The initial state is `pending`; the applicant cannot approve themselves or change the review state.
- **Approved seller:** can manage only their own storefront and products. They cannot read another seller's private data, change seller ownership, publish a product directly, or mark a payment as verified.
- **Admin:** approves/suspends seller accounts, moderates products, reviews orders and payment evidence, and can inspect an audit trail.

All seller-facing writes must go through authenticated server functions or narrowly scoped RLS policies. Never trust a seller ID, price, commission, payment status, or total supplied by the browser.

## Proposed data model

### `marketplace_sellers`

- `id uuid primary key`
- `user_id uuid not null unique references auth.users(id)`
- `store_name text not null`, `store_slug text not null unique`
- `description text`, `contact_email text`, `country_code text`
- `status text not null default 'pending'` constrained to `pending | approved | suspended | rejected`
- `reviewed_by uuid references auth.users(id)`, `reviewed_at timestamptz`, timestamps

The applicant may insert and read their own application. Only an admin-controlled server action may change `status`, `reviewed_by`, or `reviewed_at`. Public reads expose only approved storefront fields.

### `marketplace_products`

- `id uuid primary key`, `seller_id uuid not null references marketplace_sellers(id)`
- `slug text not null`, `title text not null`, `description text not null`
- `category text not null`, `image_urls text[] not null default '{}'`
- `price numeric(12,2) not null check (price >= 0)`, `currency text not null`
- `stock_quantity integer`, `status text not null default 'draft'` constrained to `draft | pending_review | active | paused | rejected | archived`
- `moderated_by uuid references auth.users(id)`, `moderated_at timestamptz`, timestamps

Public catalogue queries return only active products belonging to approved sellers. Sellers can create drafts and submit them for review, and can pause their own active listings. Only admins can activate or reject listings. Seller ownership is immutable after creation.

### `marketplace_enquiries`

- `id uuid primary key`, `product_id uuid references marketplace_products(id)`
- `seller_id uuid not null references marketplace_sellers(id)`
- `buyer_user_id uuid references auth.users(id)`
- `buyer_name text not null`, `buyer_email text not null`, `buyer_phone text`
- `message text not null`, `status text not null default 'new'` constrained to `new | quoted | accepted | declined | cancelled`
- `quoted_amount numeric(12,2)`, `quoted_currency text`, `quoted_at timestamptz`
- `created_at timestamptz not null default now()`, `updated_at timestamptz not null default now()`

The server derives `seller_id` from the selected product; it must not accept an arbitrary seller ID from the client. Sellers can view and respond only to enquiries routed to their own seller account. Buyers can read only enquiries linked to their authenticated user. Public submissions require server-side validation, consent, abuse protection and rate limiting.

## Money and order controls

The first marketplace release should be enquiry/quotation-first. Do not add automatic multi-seller checkout in this slice.

When orders and commissions are introduced later:

1. Create an immutable order-item price snapshot at the time of buyer acceptance.
2. Store currency explicitly on every monetary record; never sum different currencies without a recorded FX rate and source.
3. Calculate commissions on the server from an admin-controlled versioned rate, never from a client-supplied percentage.
4. Keep seller payable balances separate from agency revenue and from unverified payment claims.
5. Mark an order paid only after an admin verifies the payment through the existing audited payment-review workflow or a future trusted provider callback.
6. Record reversals/refunds as ledger events; do not overwrite historical amounts.
7. Require a real provider transaction reference before any payout can be marked paid.

## Required tests before enabling sellers

- Anonymous users cannot read pending/suspended seller records or non-active products.
- Seller A cannot read or modify Seller B's products, storefront, or enquiries.
- A seller cannot self-approve, self-publish, change ownership, or edit moderation fields.
- A buyer cannot read another buyer's enquiry.
- Product and enquiry server functions reject malformed values, oversized text, invalid currency, and forged seller IDs.
- Status transitions are tested, including rejection, pause, suspension and re-application.
- No payment claim, enquiry, or order can create a verified collection or seller payable by itself.

## Release gates

- Restore and reconcile migration source files against production history first.
- Add the migration and server functions in a separate reviewed change; test on a non-production Supabase project.
- Verify RLS with at least two seller accounts, two buyer accounts, an anonymous session and an admin account.
- Run formatting, lint, unit tests and production build.
- Keep the marketplace labelled as agency-managed/enquiry-first until all gates pass.
