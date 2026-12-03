# Rwanda AI Sales Agency

AI-powered digital sales and marketing agency serving businesses in Rwanda and worldwide.

## Project links

- Live website: https://rwandaaiagency.lovable.app
- Lovable editor: https://lovable.dev/projects/4a9baf77-db17-4f06-b3d7-655319733525
- GitHub source: https://github.com/josephruhangariyo96-bot/rwanda-ai-sales-agency

## Repository status

The application source has been synchronized into this repository. The `.env` file and secrets are intentionally excluded. This repository is the source-code copy; pushing to GitHub does **not** by itself publish changes to the existing Lovable website.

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

A GitHub Actions workflow runs these checks on pushes and pull requests to `main`. A failed check means the code must be corrected before treating the repository as production-ready.

## AI World Studio

The public `/studio` workspace provides editable content starter drafts, a browser-session content planner, and an image-prompt builder. These tools are transparent MVP utilities; live generative AI, media generation, credit billing and subscriptions are not enabled until their server-side providers and payment verification are configured. See [AI World Studio implementation and launch plan](docs/AI-WORLD-STUDIO.md) and [production integrations checklist](docs/PRODUCTION-INTEGRATIONS.md). Server-side AI generation is implemented but requires the owner's private `OPENAI_API_KEY` in Vercel before it can run.

## Payments

The intended payment options are MTN Mobile Money and USDT on TRON (TRC20). Crypto payments must remain disabled until the owner configures and verifies a real receiving wallet. A customer-submitted transaction hash is not automatic payment confirmation. Read [USDT TRC20 setup and verification](docs/CRYPTO-PAYMENTS.md).

Never commit wallet seed phrases, private keys, API secrets, or environment files. Configure required environment variables only in the hosting provider's private settings.

## Before production

1. Resolve all lint, test, and build failures.
2. Configure and verify production environment variables and backend services.
3. Review payment validation, database migrations, and admin verification.
4. Deploy through the intended hosting integration.
5. Verify the published website and payment flow end-to-end.

The current published Lovable website remains the live version until a new deployment is successfully built and published.
