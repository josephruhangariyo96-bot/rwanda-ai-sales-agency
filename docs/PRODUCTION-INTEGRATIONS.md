# Production integrations and launch checklist

## What this release adds

- AI Studio calls an authenticated server-side function. It tries direct Gemini first when `GEMINI_API_KEY` is configured, then falls back to OpenRouter's `openrouter/free` router when `OPENROUTER_API_KEY` is configured. Vercel AI Gateway and direct OpenAI helpers are not currently wired into this function. Provider keys remain server-only.
- AI requests require a signed-in Supabase user, have a 25-second provider timeout, a 1,600-token provider output ceiling, and a best-effort in-memory limit of five requests per user per minute per server instance.
- If neither supported key is configured, the UI explains that the owner must configure one. No fake AI result is shown.
- The existing payment page supports payment requests and manual proof submission for MTN Mobile Money and (when enabled) USDT TRC20. Admin verification remains manual.

1. Configure `GEMINI_API_KEY` as a server-only environment variable for the preferred direct Gemini provider.
1. Optionally configure `OPENROUTER_API_KEY` as a server-only fallback. OpenRouter free-model availability and limits are provider-controlled and may change.
1. Redeploy after any environment-variable change.
1. Sign in to the website and test AI Studio with non-sensitive sample text.
1. Monitor provider usage and costs. Do not enable paid credits until metering and an immutable credit ledger are implemented.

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
1. Add server-only atomic functions to reserve credits before generation and refund them on provider failure.
1. Record provider usage and cost for every completed request.
1. Grant purchased credits only from verified MTN/crypto provider events or an authorized admin action.
1. Add idempotency keys, abuse controls, and reconciliation reports.
1. Only then publish credit packs or subscriptions.

## Environment variables

See `.env.example` for variable names only. It contains no credentials. Supabase values must match the connected project. Never commit a real `.env` file.

## Supabase Auth security plan note

The connected Supabase organization is currently on the Free plan. Supabase documents leaked-password protection as available on the Pro plan and above, so this control cannot be enabled on the current plan. Upgrade the Supabase organization to Pro before enabling it under Authentication → Settings → Password Security. Do not claim this control is active until the security advisor confirms it.

## Production status

This code release is not proof that production secrets, merchant accounts, blockchain verification, credit billing, or provider callbacks have been configured. Test every integration in its provider sandbox and confirm a successful production deployment before taking customer payments.
