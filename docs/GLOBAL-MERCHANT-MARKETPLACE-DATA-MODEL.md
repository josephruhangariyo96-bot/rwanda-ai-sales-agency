# Global Merchant Marketplace — data model and security design

## Status and boundary

This is a design specification only. It does not create tables, storage buckets, API routes, merchant accounts, payment collection, public listings or production changes. Build implementation only after the existing Supabase schema and migration history are reconciled, the design is reviewed, and a separately scoped implementation is approved.

The marketplace is a future module of Rwanda AI Sales Agency. AI Africa Business Hub is its public-facing merchant-growth brand. Keep the current agency enquiry workflow operational while the marketplace is developed behind a disabled feature flag.

## Product lifecycle

1. **Enquiry** — merchant contacts the agency using the existing contact/brief form.
2. **Verification** — staff verify the representative, business identity, offer and content rights.
3. **Invitation** — after approval, staff invite the merchant to create an account. No public self-registration until tenant isolation and abuse controls pass tests.
4. **Draft profile** — merchant manages only their own business profile and submitted products/services.
5. **Moderation** — submissions remain private and unavailable to public search until a reviewer approves them.
6. **Publication** — approved, active and policy-compliant listings may appear on public pages.
7. **Campaign** — separately scoped promotion is activated only after written approval and payment/provider/legal readiness.
8. **Suspension/archive** — staff can pause or archive content; changes are audited and public pages stop serving it.

## Proposed logical entities

Names below are conceptual; they are not approved SQL table names.

| Entity              | Purpose                                                         | Important relationships                     |
| ------------------- | --------------------------------------------------------------- | ------------------------------------------- |
| Merchant account    | Tenant membership and role                                      | Auth user; one or more business memberships |
| Business            | Public identity, country, website, contacts, status             | Owner tenant; many listings                 |
| Business membership | User-to-business relationship and role                          | User, business; owner/admin/editor          |
| Listing             | Product or service submitted by a business                      | Business; category; media                   |
| Listing media       | Image/video metadata and rights declaration                     | Listing; private object key                 |
| Category and market | Moderated taxonomy and target geography                         | Listing; campaign                           |
| Review record       | Approval, rejection, reason and reviewer                        | Business/listing/campaign; staff actor      |
| Campaign            | Scope, audience, channels, dates and status                     | Business; approved creative; budget         |
| Campaign ledger     | Separates agency fee, media spend, tax, refunds and adjustments | Campaign; immutable entries                 |
| Enquiry/lead        | Customer interest and consent metadata                          | Listing/business; restricted access         |
| Audit event         | Security- and business-critical changes                         | Actor; target entity                        |

Use stable UUID identifiers, UTC timestamps, explicit status enums, created/updated actor fields and soft-archive timestamps where appropriate. Store only necessary merchant and customer data.

## Tenant and role model

- A user may belong to more than one business, but membership must be explicit and independently revocable.
- Business owners can manage membership and business profile for their own business.
- Editors can manage drafts and submissions but cannot change owners, billing, or member roles.
- Read-only analysts can see only approved campaign reporting for businesses to which they are assigned.
- Moderators can review submitted content but should not gain access to payment credentials or unrelated customer leads by default.
- Finance staff can access financial ledger records needed for reconciliation, not private creative drafts unless required.
- Platform administrators use server-side role checks and audited privileged operations.

Never trust a business ID, owner ID, role, listing status, campaign status, or price supplied by a browser. Derive user identity from the authenticated session and verify membership and permissions on the server for every operation.

## Row-level security requirements

Before release, enable RLS on every tenant-owned table and private storage object. Policies must enforce membership using the authenticated user ID and the business membership relationship, not a client-supplied tenant ID.

Required negative tests include:

- Merchant A cannot select, insert, update, delete, export or infer Merchant B's records.
- An editor cannot promote themselves to owner or invite an unauthorized administrator.
- A removed member loses access immediately, including through previously opened routes.
- Anonymous users can read only explicitly published, active, approved public fields.
- Draft, rejected, suspended and archived records are never publicly queryable.
- Public listing queries never expose internal notes, review reasons, private contact details, customer leads, or billing data.
- Storage paths are tenant-scoped and authorization checks verify the related listing/business; random object names are not authorization.
- Service-role credentials remain server-only and are never shipped to browsers.
- Admin access is checked server-side and logged; hiding a UI control is not authorization.

Do not add broad grants or permissive policies as a workaround for failed application queries. Test actual policies using separate authenticated users and anonymous sessions.

## Public content and media

Public pages should be generated only from a reviewed publication state. Validate and normalize external URLs, reject unsafe schemes, apply output escaping, and avoid embedding untrusted HTML. Restrict file type, size and dimensions; scan uploads where supported; strip sensitive metadata where appropriate; and use signed upload flows with short expiry. Provide reporting/takedown and a documented moderation queue.

Merchant declarations must cover ownership or authorization for logos, photographs, videos, trademarks and descriptions. Record the approval version and withdrawal process. Never fabricate reviews, certifications, inventory, locations, prices or customer results.

## Campaign finance and payments

Keep these concepts separate in an auditable ledger:

- Agency service fee earned.
- Merchant advertising/media budget.
- Third-party platform charges.
- Taxes.
- Refunds, chargebacks and adjustments.
- Affiliate or referral commissions, where applicable.

Do not represent media spend or merchant-held funds as agency revenue. Do not introduce an internal wallet, escrow, custody, exchange, crypto transfer or automatic withdrawal feature in this marketplace phase. Prefer merchants paying advertising platforms directly. Any collection of campaign funds requires a supported payment provider, reconciled ledger, refunds/chargeback controls, tax review and legal approval for the relevant markets.

## Privacy and international operations

Collect only information needed to operate the listing, respond to an enquiry or deliver an agreed campaign. Document purpose, lawful basis, retention, deletion, access requests, breach response, processor contracts and cross-border transfers. Customer enquiries must not be sold or forwarded to unrelated merchants. If a lead is routed to a merchant, disclose the recipient and purpose and obtain the required consent before transfer.

Support localization of listing copy and campaign content without assuming that translation creates legal compliance in the target country. Review regulated categories, sanctions, consumer protection, advertising claims, tax and local licensing requirements before accepting a campaign in each market.

## Release gates

- [ ] Supabase applied migration history reconciled exactly with repository migration sources.
- [ ] Existing schema, roles, grants, RLS policies and storage policies reviewed before proposing changes.
- [ ] Data model and threat model reviewed.
- [ ] Tenant isolation and negative authorization tests pass.
- [ ] Moderation, audit, reporting and takedown processes staffed.
- [ ] Privacy notice and merchant terms updated and reviewed.
- [ ] Payment, tax, advertising and cross-border legal requirements reviewed.
- [ ] Backup, restore, rollback and incident response tested.
- [ ] Feature flag remains off until all release gates pass.
- [ ] Separate explicit approval obtained before production migrations or public launch.
