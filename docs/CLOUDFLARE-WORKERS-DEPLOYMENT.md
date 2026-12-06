# Cloudflare Workers deployment

This branch prepares Rwanda AI Sales Agency (TanStack Start) for Cloudflare Workers. It does not switch the live Vercel domain or publish anything automatically.

## Why Cloudflare Workers

Cloudflare documents a direct TanStack Start migration from Vercel. The Free plan currently includes up to 100,000 Worker requests per day; static assets are served without charge. Review current limits before launch:
- https://developers.cloudflare.com/workers/framework-guides/web-apps/tanstack-start/
- https://developers.cloudflare.com/workers/static-assets/migration-guides/vercel-to-workers/tanstack-start/
- https://developers.cloudflare.com/workers/platform/limits/

## Connect and deploy

1. Create/sign in to a Cloudflare account at https://dash.cloudflare.com/.
2. Open **Workers & Pages** and choose **Create application** → **Workers** → **Import a repository**.
3. Connect the GitHub account that owns `josephruhangariyo96-bot/rwanda-ai-sales-agency`.
4. Select branch `migration/cloudflare-workers` for the first test deployment.
5. Use the Bun package manager. Build command: `bun run build`. Deploy command: `bunx wrangler deploy`. If the build system does not install Bun automatically, set the install command to `bun install`.
6. Keep the generated `*.workers.dev` address as a test URL. Do not change the production domain until the new deployment passes the checks below.

## Required Worker secrets and variables

Set these in the Worker **Settings → Variables and Secrets**. Add secret values through Cloudflare's dashboard only; never commit them to Git or send them in chat.

- `SUPABASE_URL`: existing Supabase project URL.
- `SUPABASE_PUBLISHABLE_KEY`: existing Supabase publishable key.
- `VITE_SUPABASE_URL`: same Supabase URL, needed by the browser build.
- `VITE_SUPABASE_PUBLISHABLE_KEY`: same publishable key, needed by the browser build.
- `AI_GATEWAY_API_KEY`: Vercel AI Gateway API key. The Vercel OIDC token is deployment-specific and must not be copied; use the API-key fallback. Confirm that the key is accepted by the Vercel AI Gateway from the Cloudflare runtime.

If browser-prefixed variables are needed at build time, add them to the build environment as well as the Worker runtime variables. Never expose `AI_GATEWAY_API_KEY` as a `VITE_*` variable.

## Acceptance tests before production cutover

- Confirm the home page and `/studio` load on the `workers.dev` address.
- Sign in and confirm Supabase authentication works.
- Run one non-sensitive AI text generation test and confirm the result is returned.
- Check Worker logs for authentication, environment-variable, and AI Gateway errors.
- Test the payment request and manual proof-submission screens. MTN MoMo remains manual; no Collections API is configured.
- Test the PWA install flow on Android.

Only after these checks pass should the production domain be moved. Keep the existing Vercel deployment intact as rollback until the Cloudflare site is stable.

## Known limitations

- This migration changes hosting only. It does not add persistent content history, paid credits, subscriptions, automatic MTN collections, or automatic USDT verification.
- AI generation still calls the Vercel AI Gateway endpoint from the Cloudflare Worker. The API key must be valid for that endpoint and must be stored as a Cloudflare secret.
- Cloudflare Workers Free has a daily request quota and runtime limits. Monitor usage and upgrade only if the project actually needs it.
