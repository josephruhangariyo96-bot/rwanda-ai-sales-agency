# Global Revenue, Mining Tools & Compliance Roadmap

## Product goal

Build Rwanda AI Sales Agency as a trustworthy international platform with several independent, clearly priced revenue streams. Revenue is earned from real customer value; no user deposits are treated as mining revenue, no fixed returns are promised, and no simulated balances are presented as withdrawable funds.

## Revenue streams

1. **AI subscriptions and usage credits** — paid tiers for AI Africa Hub and AI World Studio, with transparent quotas, per-use costs, invoices, cancellation, and provider-cost controls.
2. **Business automation services** — lead capture, campaign generation, translation, customer-support automation, and managed services for SMEs; charge setup fees and monthly retainers.
3. **AI Market commissions** — charge a disclosed marketplace commission on completed sales of digital services and approved products; support seller verification, disputes, refunds, and order status.
4. **Rwanda Daily Morning sponsorships** — clearly labelled sponsored placements and paid business listings; keep editorial coverage independent from advertisers.
5. **Mining intelligence tools** — mining profitability calculator, network difficulty/hashrate data, hardware/electricity cost scenarios, pool comparison, worker monitoring, payout history, and alerts. These are software/data services, not an investment product.
6. **Mining pool integrations** — begin with read-only integrations such as F2Pool account statistics and transaction history. Users retain control of pool accounts and payout addresses. Never collect seed phrases, private keys, or exchange passwords.
7. **Affiliate/referral income** — disclose partner relationships and pay commissions only on independently verified partner events; prohibit fake earnings claims and self-referral abuse.

## Mining product safety boundary

- Display estimated revenue separately from realized pool payouts.
- Include electricity, hardware depreciation, pool fees, network difficulty, uptime, and payout threshold in profitability estimates.
- Label estimates with source, retrieval time, assumptions, and uncertainty.
- Do not sell cloud-mining contracts, pooled mining investments, guaranteed yields, or user-funded mining allocations as part of the initial release.
- Do not operate mining facilities, custody customer crypto, exchange assets, transmit assets for customers, or run an on-platform wallet until Rwanda counsel and CMA/BNR confirm the applicable licence/authorization and it has been obtained.
- The F2Pool integration must remain read-only in phase one. The official API documents read-only account pages, balance and transaction queries, and separately describes pool-side wallet/payout settings. The application must not imply that a read-only API token can execute withdrawals.

## Wallet and withdrawal design

1. Start with **customer-owned external wallets**: users configure payout addresses directly with their mining pool/provider.
2. In the app, show verified provider payout records and on-chain transaction references as evidence, not as a platform-held balance.
3. For revenue earned by the agency from subscriptions/services, use a supported payment provider and business payout account. Withdraw agency revenue to the owner's business-controlled account/wallet only after provider and legal eligibility checks.
4. If a future feature requires platform custody, exchange, transfer, or crypto payouts to customers, keep it disabled behind a compliance feature flag until legal approval, licensing, AML/KYC, sanctions screening, transaction monitoring, reconciliations, and an independent security review are complete.
5. Never ask users to submit seed phrases or private keys. Store only public wallet addresses where needed, protect changes with step-up authentication, cooldowns, and audit logs.

## Legal and governance gate (Rwanda)

Rwanda Law No. 023/2026 of 25 May 2026 regulates virtual-asset business. CMA published draft implementing regulations in November 2026. Before enabling any regulated virtual-asset activity, obtain written advice from qualified Rwanda counsel and written confirmation from the competent regulator on the exact business model, including whether a CMA licence, authorization, sandbox approval, or BNR authorization is required. This roadmap is an engineering plan, not legal advice.

## Technical workstreams and acceptance criteria

### A. Security and database integrity — P0
- Reconcile every repository migration file with production migration history before any new DDL.
- Review all exposed-schema RLS policies and all SECURITY DEFINER functions; revoke unnecessary EXECUTE grants and ensure ownership/role checks are enforced server-side.
- Review service-role use, RPC grants, audit logs, rate limits, and secrets exposure.
- Resolve the current Supabase advisor findings: four authenticated-callable SECURITY DEFINER functions, two RLS-enabled tables without policies (confirm intentional private-only access), leaked-password protection disabled, and three unindexed foreign keys.
- Run Supabase security/performance advisors and regression tests after changes.
- Never apply a production migration until source review, staging validation, backup/rollback plan, and explicit approval.

### B. Monetization and billing — P0
- Centralize product/plan catalog, prices, usage quotas, entitlements, invoice records, payment attempts, refunds, and webhook event idempotency.
- Verify every payment server-side with provider signatures; never trust client success redirects.
- Add subscription lifecycle handling: trial, active, past due, canceled, refunded, and grace period.
- Enforce usage limits before expensive AI/provider calls; record provider cost and gross margin per feature.
- Do not enable paid plans until payment provider onboarding, settlement currency, refund policy, tax/accounting treatment, and Rwanda availability are confirmed.

### C. Wallet/accounting ledger — P0
- Distinguish agency revenue, customer payments, provider mining rewards, referral commissions, refunds, and pending withdrawals.
- Use append-only ledger events, unique provider event IDs, idempotency, and reconciliation reports.
- Never create credits from unverified screenshots or user-entered transaction hashes alone.
- Admin adjustments require reason, actor, evidence, and immutable audit history.

### D. Mining intelligence — P1
- Add calculators and public network data first; show estimated net profit only after electricity and fees.
- Implement read-only F2Pool integration server-side using a dedicated read-only token; redact credentials from logs.
- Add worker health, hashrate trend, payout threshold, pool transaction history, and alerts.
- Test API errors, stale data, rate limits, token rotation, and account isolation.
- Do not control miners or promise mining rewards.

### E. Product completion and international readiness — P1
- Complete AI Africa Hub, AI World Studio, AI Market, CHH, and Rwanda Daily Morning end-to-end.
- Support responsive mobile UX, accessible layouts, localization (English/Kinyarwanda first), SEO metadata, sitemap, structured data, and public help pages.
- Add privacy policy, terms, risk disclosures, refund/cancellation policy, contact/support SLA, and transparent pricing.
- Add analytics for activation, conversion, retention, churn, paid usage, gross margin, and acquisition source; collect only necessary data.
- Add abuse prevention, moderation, customer support workflows, backups, incident response, and uptime monitoring.

### F. Release process — P0
- Keep feature work in pull requests.
- Require formatting, lint, unit/integration tests, production build, dependency/security checks, and preview deployment before merge.
- Test real user journeys with sandbox payment credentials before production.
- Deploy gradually, verify logs and key flows, and retain rollback instructions.
- Do not bypass build quotas by repeatedly retrying deployments; use the approved plan/CI strategy.

## Suggested order

1. Resolve database/security/migration reconciliation.
2. Review and complete PR #79 (Rwanda Daily Morning) and obtain a working preview.
3. Fix billing, payment verification, ledger, and withdrawal accounting.
4. Add the AI subscription and marketplace revenue paths.
5. Add read-only mining intelligence and F2Pool integration.
6. Complete international UX, content, support, and growth instrumentation.
7. Legal review and licensing decision before any regulated crypto functionality.
8. Staged release with real payments and verified payout reconciliation.

## Honest launch standard

A feature is complete only when its production path has been exercised end-to-end, including failure cases, permissions, accounting, user-visible status, and monitoring. A READY Vercel deployment or passing CI alone does not prove that payments, mining payouts, or withdrawals work.
