# Unified platform module release tracker

## Platform rule

Rwanda AI Sales Agency is the single product, repository and canonical deployment target. All initiatives below are modules in this application; do not create independent production sites or repositories for them.

Repository: `josephruhangariyo96-bot/rwanda-ai-sales-agency`  
Canonical target: `https://rwanda-ai-sales-agency.vercel.app`

This tracker is an engineering control document, not proof that a module is deployed or commercially operational. Update each row only when a commit, automated test, and (where applicable) production evidence can be linked.

## Module readiness snapshot

| Module                 | Current verified foundation                                                                                                       | Remaining release blockers                                                                                                                                                                                                                                                                        |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rwanda AI Sales Agency | Main agency site, service/pricing/contact flows and admin foundations exist.                                                      | Reconcile canonical Vercel project and production commit; verify lead/order/payment flows end-to-end; resolve production deployment quota and commercial hosting eligibility.                                                                                                                     |
| AI Africa Business Hub | Trilingual business hub route exists on main and uses the shared lead capture flow.                                               | Test lead ownership, validation, admin review, and customer follow-up; ensure all links remain inside the unified application.                                                                                                                                                                    |
| AI World Studio        | Studio route exists on main.                                                                                                      | Verify route, content, enquiry capture and admin workflow; add automated route and accessibility coverage.                                                                                                                                                                                        |
| AI Market              | Trilingual agency-managed catalogue exists; seller foundation and security acceptance documents define a safe enquiry-first path. | Seller persistence, seller-scoped RLS, moderation, buyer enquiry ownership, server-side validation and audit tests are not yet released. Keep public multi-vendor checkout disabled.                                                                                                              |
| Crypto Harvest Hub     | Mining estimator and read-only telemetry/security foundations exist in reviewed branches.                                         | Reconcile migration sources against the 68 migrations already applied in Supabase; implement and test trusted provider verification; derive admin actor from authenticated server session; deploy and verify collector before showing real telemetry. Never credit balances from telemetry alone. |
| Jobs & Careers         | Trilingual route exists in source.                                                                                                | Verify generated route tree on main, validate job application capture and admin handling, and add route-level tests.                                                                                                                                                                              |
| Rwanda Daily Morning   | Trilingual editorial route and admin publishing/API work exist in source.                                                         | Verify generated route tree and API route on main; test publication permissions, Kigali-local date boundaries, and public/private response behavior.                                                                                                                                              |

## Cross-platform release gates

1. **Single source of truth:** changes are made in this repository and reviewed through pull requests. No module is treated as a separate production product.
2. **Route integrity:** generated TanStack route tree must be produced by the configured build lifecycle, never hand-edited. CI asserts every expected route and API route.
3. **Authentication and authorization:** server actions derive the actor from a verified session. Never trust user IDs, role flags, merchant IDs, or admin claims supplied by the browser.
4. **Database safety:** inventory the exact production migration history and reconcile every source file before proposing DDL. Test migrations and RLS in a disposable non-production project first.
5. **Financial integrity:** payment references remain pending until independently verified by an authorized reviewer or trusted provider callback. Use immutable, idempotent ledger events and compensating reversals. No telemetry, estimate, screenshot, or client-submitted reference may create a cash balance or payout.
6. **Automation safety:** default workflows to `suggest_only`. External messages, publishing, paid ads, payment verification, refunds, payouts, ledger changes, deployments and migrations require a durable approval record, server-derived actor, audit event and idempotency protection.
7. **Privacy:** do not expose service-role credentials, payment destination secrets, applicant personal data, or private customer records in public APIs, logs, or client bundles.
8. **Quality:** formatting, lint, unit tests, production build and route assertions must pass on the exact PR head SHA.
9. **Production evidence:** a successful PR build is not a production deployment. Verify deployment URL, project identity, commit SHA, readiness and smoke tests before reporting production status.
10. **Commercial honesty:** no guaranteed revenue, mining yield, job placement, campaign performance, or seller payout claims. Clearly distinguish estimates, enquiries, verified receipts, refunds, liabilities and realized profit.

## Change and approval boundaries

Safe repository work may proceed on isolated branches and draft pull requests. The following actions require explicit owner approval and fresh evidence: merging, production promotion, applying Supabase migrations, changing secrets or billing, verifying or moving money, sending customer communications, spending on ads, and deleting secondary projects or domains.

## Immediate sequence

1. Keep the route-tree repair in PR review until generated routes and wrapper/plugin lifecycle are proven on its exact head.
2. Finish Automation Centre approval persistence and server-derived identity before exposing approve/execute actions.
3. Implement AI Market seller onboarding and enquiry persistence only after migration reconciliation and a disposable-project RLS test suite.
4. Complete Crypto Harvest Hub provider verification and claim authorization independently of telemetry collection.
5. Add route/API tests for AI Africa Business Hub, AI World Studio, Jobs & Careers and Daily Morning.
6. Reconcile the canonical Vercel project and production deployment only when the platform quota permits; do not create a paid plan or delete other projects without approval.
