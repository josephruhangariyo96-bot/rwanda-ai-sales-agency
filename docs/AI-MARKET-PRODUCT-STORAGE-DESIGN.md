# AI Market Product Storage and Moderation Design

## Status

Design only. This document does not create database objects, enable seller storefronts, publish listings, or change production data. The current seller application is an enquiry handled by the existing Leads CRM. Listing persistence must be delivered separately after the migration has been generated and verified through the Supabase CLI workflow.

## Product record

Proposed `public.ai_market_listings` columns:

- `id uuid primary key default gen_random_uuid()`
- `seller_user_id uuid not null references auth.users(id)`
- `title text not null` (3–120 characters after NFC normalization)
- `description text not null` (20–5000 characters)
- `category text not null` (2–60 characters)
- `price numeric(12,2) not null check (price >= 0)`
- `currency text not null check (currency in ('USD','RWF','EUR','GBP'))`
- `status text not null default 'draft'` with allowlist: draft, submitted, needs_changes, approved, rejected, suspended
- `admin_review_note text` (never exposed publicly)
- `reviewed_by uuid references auth.users(id)`
- `reviewed_at timestamptz`
- `created_at, updated_at timestamptz not null default now()`

Add indexes for `seller_user_id`, `status`, and public catalogue ordering. Avoid storing bank credentials, private keys, identity document numbers, or payment secrets in listing records.

## Access model

Enable RLS. Revoke broad table privileges first; grant only the minimum required.

- Anonymous visitors: read only approved listings through a deliberately public-safe projection; never expose seller email, admin notes, internal review metadata, or private fulfilment information.
- Authenticated sellers: read their own records; create drafts with their own `seller_user_id`; edit only draft/needs_changes records they own. They cannot approve, reject, suspend, or directly alter review metadata.
- Admin: review and moderate through a narrowly scoped database function that checks `auth.uid()` and `public.has_role(auth.uid(), 'admin'::public.app_role)`. Keep the function search_path empty and revoke default PUBLIC execute privileges.
- A seller resubmission must not mutate an already-approved public version in place. Use immutable listing revisions or a separate pending revision so the last approved version remains visible until the replacement is approved.

## Moderation transitions

- Seller: draft -> submitted; needs_changes -> submitted.
- Admin: submitted -> needs_changes | approved | rejected; approved -> suspended; suspended -> approved | rejected.
- Seller cannot change moderation status, reviewer identity, review timestamps, or public visibility.
- Every moderation decision records actor, prior status, new status, listing ID, and timestamp in an append-only audit trail. Do not include payment secrets or unnecessary personal data.

## Public catalogue

Expose only approved current revisions. Public queries must enforce status in the database, not merely hide rows in client code. Use pagination, bounded search input, allowlisted sort fields, and rate limits for public enquiry endpoints. Product detail pages must not infer seller approval from a client-provided status.

## Payments and orders

Do not implement checkout, escrow, commission, or payouts as part of listing storage. Until a separate verified payment and settlement design exists:
- product pages are enquiry-only;
- quotes are reviewed and confirmed by Admin;
- MTN MoMo and USDT TRC20 proofs are manually checked;
- no payment screenshot alone is proof of settlement;
- no seller payout is enabled;
- no member deposits or balances are redirected.

## Required verification before implementation

1. Generate a migration using `supabase migration new <descriptive-name>` (do not hand-invent migration timestamps).
2. Check actual deployed schema and migration history for drift before applying anything.
3. Test RLS as anon, seller A, seller B, admin, and service role; include attempts to forge seller IDs and moderation fields.
4. Verify public queries cannot expose admin notes or seller private contact data.
5. Run Supabase security advisors and SQL tests; verify indexes and foreign keys.
6. Keep production migration, merge, and deployment behind explicit approval.

## Current implementation boundary

The listing state machine and input validation helper are policy groundwork only. Seller applications continue to use the existing Leads CRM. No product storage, live seller accounts, public vendor storefronts, multi-vendor checkout, or payouts should be advertised as available until the controls above are implemented and verified.
