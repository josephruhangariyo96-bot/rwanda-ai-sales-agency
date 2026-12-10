# Rwanda AI Sales Agency

AI-powered digital sales and marketing agency serving businesses in Rwanda and worldwide. The creator workspace is branded **AI World Studio**.

## Project links

- Live website: https://rwanda-ai-sales-agency.vercel.app
- Lovable editor: https://lovable.dev/projects/4a9baf77-db17-4f06-b3d7-655319733525
- GitHub source: https://github.com/josephruhangariyo96-bot/rwanda-ai-sales-agency

## Repository status

The application source is synchronized into this repository. The `.env` file and secrets are intentionally excluded. This repository is the source-code copy; pushing to GitHub does **not** by itself publish changes to the separate Lovable-hosted website.

## Local development

The project uses Bun.

```sh
bun install --frozen-lockfile
bun run dev
```

Available verification commands:

```sh
bun run lint
bun run test
bun run build
```

A GitHub Actions workflow runs these checks on pushes and pull requests to `main`. A successful workflow and Vercel deployment confirm the code builds and passes configured checks; they do not by themselves verify third-party services end-to-end.

## AI Africa Business Hub

The `/business-hub` page introduces the agency's business-growth and merchant-promotion programme for Rwanda, Africa and international markets. The current release accepts enquiries for business visibility, product promotion and lead-generation campaign planning; it is not yet an open vendor marketplace or paid advertising checkout. See [Global Business Visibility and Merchant Promotion](docs/GLOBAL-BUSINESS-VISIBILITY-AND-MERCHANT-PROMOTION.md), [Merchant Campaign Operations](docs/MERCHANT-CAMPAIGN-OPERATIONS.md), and [Global Merchant Marketplace Data Model](docs/GLOBAL-MERCHANT-MARKETPLACE-DATA-MODEL.md) for onboarding, verification, tenant security and marketplace launch gates.

## AI World Studio

The public `/studio` workspace provides editable content drafts, a browser-session content planner, an image-prompt builder, multilingual video production packs, and an AI voice-over workflow. Video production packs prepare concepts, scripts, storyboards, shot lists, captions, thumbnail prompts and editing guidance; they are production plans, not rendered video files. Voice-over generation depends on configured server-side Gemini text-to-speech access and provider quota. The authenticated text-generation function currently tries direct Gemini first when `GEMINI_API_KEY` is configured, then falls back to OpenRouter's `openrouter/free` router when `OPENROUTER_API_KEY` is configured. Vercel AI Gateway and direct OpenAI helper functions exist in the codebase but are not currently wired into this server function. Never expose provider keys in browser code. Live signed-in generation and audio download still need end-to-end verification after provider access is configured.

Persistent content history, credit billing, subscriptions, and automatic video rendering are not enabled. See [AI World Studio implementation and launch plan](docs/AI-WORLD-STUDIO.md) and [production integrations checklist](docs/PRODUCTION-INTEGRATIONS.md).

## Campaign Centre and administration

The `/campaign-centre` workspace prepares multilingual advertising campaign drafts and budget/channel plans. Draft generation requires a signed-in account and a configured server-side AI provider. Campaign publishing, scheduling, direct platform posting, and external messaging are not connected; human/admin approval is required. Ad budgets and external platform charges are never spent automatically.

The authenticated Admin dashboard includes an in-dashboard notification panel for new leads, overdue follow-ups, and payment requests awaiting manual verification. Notifications refresh while the dashboard is open and on window focus; they are not browser push, SMS, email, or offline alerts. The security posture review and baseline hosting security headers are documented in the repository. These controls improve protection but do not certify the site as invulnerable or replace penetration testing.

## Payments

The current payment page supports payment requests and manual proof submission for MTN Mobile Money and, when enabled, USDT on TRON (TRC20). Payment review is manual; automatic MTN collection and automatic blockchain verification are not configured. Do not treat a customer-submitted transaction reference or hash as proof of payment.

Automatic MTN collection requires an MTN Rwanda merchant account, production API credentials, and a verified HTTPS callback. Automatic USDT verification requires a trusted TRON data provider and server-side transaction validation. See [USDT TRC20 setup and verification](docs/CRYPTO-PAYMENTS.md).

Never commit wallet seed phrases, private keys, API secrets, or environment files. Configure credentials only in private hosting settings.

## Before full production launch

1. Sign in and test AI text generation with non-sensitive sample text.
2. Verify Supabase authentication, database access, and row-level security using real test accounts.
3. Complete lint, test, and build checks for each source change.
4. Obtain and configure MTN merchant credentials before enabling automatic collection.
5. Independently verify the business TRON receiving address and configure a trusted blockchain verification provider before enabling automatic USDT verification.
6. Implement and test persistent user content, credit ledger, admin authorization, and payment callbacks before selling subscriptions or AI credits.
7. Verify all customer-facing flows end-to-end before announcing them as live.

## Supabase migration history

The repository's `supabase/migrations/` directory must retain the exact source for every migration already recorded in the linked Supabase project. Some recovered SQL files are historical sources for migrations that are already applied; do not execute them again or reset production to reconcile history. See [the production migration reconciliation report](docs/production-migration-reconciliation-2026-12-08.md) for the recovery inventory and remaining gaps.
