# Production integrations and launch checklist

## What this release adds

- AI Studio calls an authenticated server-side function through Vercel AI Gateway. `AI_GATEWAY_API_KEY` is read only on the server and is never sent to the browser.
- AI requests require a signed-in Supabase user, have a 25-second timeout, a 900-token output ceiling, and a best-effort limit of five requests per user per minute.
- If the key is absent, the UI explains that the owner must configure it. No fake AI result is shown.
- The existing payment page supports payment requests and manual proof submission for MTN Mobile Money and (when enabled) USDT TRC20. Admin verification remains manual.

## Owner actions required before live AI

0. Configure both `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` for server functions, and `VITE_SUPABASE_URL` plus `VITE_SUPABASE_PUBLISHABLE_KEY` for the browser. Use the URL and publishable key from the same Supabase project. Without the publishable key, authentication and AI Studio sign-in cannot work.

1. A Vercel AI Gateway API key is already configured as a server-only Vercel environment variable. Monitor Gateway usage and budgets in Vercel.
2. In Vercel, confirm `AI_GATEWAY_API_KEY` (or the supported lowercase `ai_gateway_api_key`) is present for the deployment environment.
3. The current server integration uses Vercel AI Gateway and the model `openai/gpt-4o-mini`.
4. Redeploy after any environment-variable change.
5. Sign in to the website and test AI Studio with non-sensitive sample text.
6. Set a low Gateway spending budget initially and monitor usage. AI generation has a real per-request cost.

Do not paste API keys into GitHub, source code, a browser form, or this chat.

## MTN Mobile Money

The website's current MTN MoMo path is **manual payment + proof + admin review**, not automatic collection. To enable automatic MTN MoMo collection, the business owner must first obtain an MTN MoMo merchant account and production API credentials for the Rwanda Collection product. The integration requires the subscription key, API user, API key, production base URL, and a public HTTPS callback URL. These must be added as server-only environment variables and tested with MTN's official sandbox before production.

Do not mark a payment as paid from a browser redirect or a customer-submitted transaction ID. Only a verified provider callback or a server-to-server status check may activate a paid order. Callback handling must authenticate the provider, validate amount/currency/reference, and be idempotent.

## USDT on TRON (TRC20)

The existing flow accepts a transaction hash for manual review. It does not automatically inspect the blockchain. Before enabling crypto in Admin, independently verify the receiving wallet address and confirm that it belongs to the business. The owner must also choose a reliable TRON data provider and obtain its API credentials. Automatic verification must confirm:

- Successful, sufficiently confirmed transaction on TRON mainnet
- Exact USDT TRC20 token contract, not a lookalike token
- Correct receiving address and expected amount
- A unique transaction hash not previously credited
- Correct order/reference association and idempotent processing

Never ask for or store a wallet seed phrase or private key on the website. A public receiving address is not a signing key.

## Paid AI credits and subscriptions

Credits are intentionally **not sold or deducted yet**. A safe credit system needs a database-backed immutable ledger, atomic debit/refund operations, per-user balances, admin audit trail, and payment-webhook verification. Do not simply store a balance in local storage or trust a client-provided amount.

Recommended order:
1. Apply and test a database migration for credit accounts and immutable ledger entries.
2. Add server-only atomic functions to reserve credits before generation and refund them on provider failure.
3. Record provider usage and cost for every completed request.
4. Grant purchased credits only from verified MTN/crypto provider events or an authorized admin action.
5. Add idempotency keys, abuse controls, and reconciliation reports.
6. Only then publish credit packs or subscriptions.

## Environment variables

See `.env.example` for variable names only. It contains no credentials. Supabase values must match the connected project. Never commit a real `.env` file.

## Production status

This code release is not proof that production secrets, merchant accounts, blockchain verification, credit billing, or provider callbacks have been configured. Test every integration in its provider sandbox and confirm a successful production deployment before taking customer payments.
