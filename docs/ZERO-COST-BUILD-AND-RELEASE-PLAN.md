# Zero-cost development and release path

## Goal

Finish Rwanda AI Sales Agency as one integrated application in this repository. AI Market, AI Africa Business Hub, AI World Studio, Crypto Harvest Hub, Jobs & Careers, agency CRM, payments and administration remain modules of this one product. Do not create separate production sites or repositories for these modules.

## Cost rule

- Do not create a paid Supabase development branch or enable paid compute without the owner's explicit approval.
- Do not upgrade Supabase, Vercel, GitHub, or any provider as a prerequisite for ordinary code work.
- Prefer local development, local Supabase, GitHub pull-request checks, and existing free-tier resources.
- Do not promise that hosting, AI inference, email/SMS, domains, payment-provider access, or continuous compute will remain free. Use a provider only after checking its current limits and any usage charges.
- Never put API keys, service-role keys, wallet secrets, or signing keys in source control or browser bundles.

## Safe development sequence

1. Work in this repository and use a short-lived feature branch for each coherent change.
2. Run the existing checks: `bun install --no-save`, `bun run test`, and `bun run build`; run the changed-file lint/format checks used by the repository workflow.
3. For database work, install and start Supabase CLI locally with Docker on the developer's computer. Use a local database and synthetic test identities/data. Do not point local migrations at production.
4. Reconcile every production migration version to its trusted SQL source before proposing any database DDL. Never reset production, replay applied migrations, or edit production migration history to make drift disappear.
5. For AI Market, implement and test merchant membership, listings, order snapshots, commissions, and payout requests only in disposable/local development. Test cross-merchant IDOR, self-promotion, price tampering, duplicate payment references, ledger idempotency, refund reversals, and payout authorization.
6. Keep merchant onboarding, multi-vendor checkout, commission settlement, and payouts disabled until schema, RLS, server authorization, audit, payment verification, and negative tests pass.
7. Keep MTN MoMo and USDT TRC20 payment proof under manual admin review. A customer-submitted reference/hash is not proof of payment.
8. Keep Crypto Harvest telemetry separate from the reward ledger. Never credit rewards from unverified device telemetry or claim mining income without independently verified infrastructure and payouts.
9. Use server-side authorization for all privileged operations. Automation defaults to `suggest_only`; require an explicit human approval for publishing, customer communications, payment verification, refunds, payouts, role changes, financial ledger changes, production migrations, and deployments.
10. Open a draft pull request, run CI, review the diff and security implications, then request approval before any production database or deployment action.

## Current known blockers (2026-12-09)

- Production migration history and repository migration sources still need reconciliation; see [the reconciliation report](production-migration-reconciliation-2026-12-08.md) and GitHub issue #106.
- AI Market multi-vendor schema is not present in production. Its implementation/testing plan is tracked in GitHub issue #107.
- A paid Supabase development branch was measured at approximately USD $0.01344/hour. This path deliberately avoids creating it.
- The existing public AI Market page is an agency-managed service catalogue and enquiry flow; it is not yet a live multi-vendor storefront or automated marketplace checkout.
- Production deployment and third-party AI/payment integrations must be verified independently; a passing build does not prove that those external services work.

## Definition of done

- All modules are reachable within the single Rwanda AI Sales Agency app and share authentication, navigation, admin controls, audit conventions, and the approved service/payment flow.
- Every customer-facing form has validation, clear success/error states, accessible mobile layouts, and server-side abuse protection.
- Every privileged server action enforces authorization independently of UI visibility.
- Database migrations are reproducible and reviewed; RLS and grants are tested with anonymous, customer, merchant, and admin identities.
- Payments, refunds, commissions, and payouts reconcile to provider evidence and immutable audit records.
- Tests, lint/format checks, and production build pass on the final commit.
- Public production URL and Android package are smoke-tested on real devices; no feature is described as live unless its complete flow is verified.
- Production changes are released only after explicit approval and a documented rollback/disable plan.
