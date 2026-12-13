# Privacy-First Acquisition Analytics — Implementation Design

**Status:** Engineering design only; not deployed.  
**Related work:** GitHub Issue #279.  
**Scope:** Public website acquisition and conversion measurement for Rwanda AI Sales Agency and its public project pages.

## 1. Objective

Measure the path from organic discovery to a genuine business enquiry without collecting unnecessary personal data or changing payment, wallet, or reward records.

The analytics system must answer:
- Which public pages attract visits?
- Which organic channels and UTM campaigns bring visits?
- Which calls to action are used?
- How many visitors start and complete an enquiry?
- Which enquiries become qualified leads, orders, and verified payments?

Do not treat visits, clicks, enquiries, orders, payment requests, and verified revenue as the same metric.

## 2. Existing application architecture

- App uses TanStack Start and React.
- Public routes render under `src/routes/__root.tsx`.
- Lead form is `src/components/site/LeadForm.tsx`.
- Lead submissions call the server function `submitLead` in `src/lib/public.functions.ts`.
- Public intake already uses server-side validation and a database RPC.
- Admin server functions are in `src/lib/admin.functions.ts` and require authenticated admin role checks.

Implementation should follow this server-function pattern. Do not create a browser-to-table insert path or expose service-role credentials.

## 3. Event contract

Initial allowlisted events:
- `page_view`
- `cta_click`
- `lead_form_start`
- `lead_submitted`
- `marketplace_order_requested`
- `payment_request_created`

Allowlisted properties:
- `event_name`
- `occurred_at` (server timestamp preferred)
- `public_path` (normalized pathname only; reject query strings and fragments)
- `session_id` (random first-party anonymous identifier)
- `utm_source`, `utm_medium`, `utm_campaign`, `utm_content` (length-limited allowlisted strings)
- `referrer_host` (hostname only, validated and length-limited)
- `cta_id` (stable developer-defined identifier, not free text)
- `language` (allowlisted: en, fr, rw)

Never accept arbitrary JSON properties from the browser.

## 4. Data minimization and privacy

Never store:
- Names, email addresses, phone numbers, company names, or countries from enquiry forms.
- Free-text enquiry messages or form field values.
- Full referrer URLs, URL query strings, or URL fragments.
- Raw IP addresses, user-agent strings, browser fingerprints, or device identifiers.
- Payment evidence, transaction IDs, wallet addresses, crypto hashes, balances, or mining telemetry.
- Authentication tokens, cookies, or Supabase session details.

Do not derive a persistent cross-site identity. Session identifiers should be random, first-party, short-lived, and rotated according to the published retention policy. Do not use fingerprinting.

If analytics consent is required by the applicable privacy policy or law, respect it before creating or sending analytics identifiers/events. Update the privacy notice before enabling collection.

## 5. Server ingestion and security

- Browser calls a TanStack Start server function with a small, validated event payload.
- Server validates event name, path, UTM values, referrer host, language, identifier format, and payload size.
- Server normalizes paths and strips all query strings/fragments.
- Server applies rate limits and rejects malformed or excessive events.
- Server writes through a server-only Supabase client or narrowly scoped database RPC.
- No public table SELECT/INSERT grants for raw event storage.
- RLS enabled; no anon/authenticated access to raw analytics rows.
- Admin access uses the existing authenticated middleware plus explicit `has_role(..., 'admin')` check.
- Avoid logging payloads containing session IDs or referrer data.
- Protect ingestion against event replay or accidental duplicate submissions where feasible.

## 6. Conversion attribution

Attribution must not join raw event records to personal enquiry details in a way that exposes a visitor's browsing history.

Preferred approach:
- Keep anonymous aggregate event counts separate from the leads table.
- If attribution is essential, capture only the first-touch allowlisted campaign fields in the existing server-side lead intake path, with a clearly documented purpose and privacy notice.
- Do not attach a complete event timeline to a named lead.
- Report aggregate conversion counts by campaign and time window.
- Verified revenue must come from the authoritative payment/ledger source, not client events or analytics estimates.

## 7. Admin reporting

Initial admin-only dashboard metrics:
- Public page views by path and date.
- Sessions by UTM source/medium/campaign.
- CTA clicks by stable CTA identifier.
- Lead form starts and successful submissions.
- Marketplace order requests.
- Payment requests created.
- Qualified leads and closed leads from the existing lead workflow.
- Verified payments/revenue only from the authoritative payment records.

Display counts and conversion rates with clear denominators and date ranges. Show zero/unknown distinctly from missing instrumentation. Do not infer search-engine indexing from page views.

## 8. Retention and operational controls

Before production:
- Choose and document a short retention period appropriate to the analytics purpose.
- Implement automated deletion/aggregation after the retention window.
- Document data access roles and incident handling.
- Add a visible privacy notice explaining analytics and controls.
- Ensure consent preferences are respected where applicable.
- Add monitoring for ingestion errors and unusual event volume without logging sensitive payloads.

## 9. Test and rollout plan

### Unit tests
- Valid and invalid event schemas.
- Path normalization removes query and fragment.
- UTM allowlist and max lengths.
- Referrer hostname validation.
- Rejection of arbitrary fields and PII-shaped properties.
- Payload size and rate-limit boundaries.

### Integration/security tests
- Anonymous caller cannot read raw analytics.
- Anonymous caller cannot directly insert into raw analytics table.
- Authenticated non-admin cannot read dashboard aggregates.
- Admin can read aggregate metrics only.
- Service-role key is never included in browser bundles or responses.
- Malformed and replayed events do not bypass limits.
- Lead submissions continue to work if analytics is unavailable.

### Rollout
1. Build migration and server-only ingestion in an isolated database/project.
2. Run tests against anonymous, authenticated, and admin roles.
3. Verify the deployed app's actual source branch and environment variables.
4. Deploy to preview only and inspect browser network requests and database grants.
5. Confirm privacy notice and consent behavior.
6. Obtain explicit production approval before production migration/deployment.
7. Compare analytics counts with platform data for a controlled test window.

## 10. Explicit non-goals

This work must not:
- Change payment verification, wallet balances, mining rewards, commissions, or withdrawal settlement.
- Enable third-party advertising trackers by default.
- Send marketing messages or publish posts to social accounts.
- Claim increased traffic, rankings, customers, or revenue without measured evidence.
- Expose visitor-level histories to the admin dashboard.
