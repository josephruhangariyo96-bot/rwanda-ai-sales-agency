# ViaBTC and AntPool read-only API integration

## Scope

This release adds independent admin-only status checks for ViaBTC and AntPool alongside the existing F2Pool read-only panel. Each provider is isolated: an unavailable provider must not prevent the others from being queried. All credentials stay in server-only Vercel environment variables. The integrations call read endpoints only and do not configure miners, change payout settings, move funds, distribute hashrate, or credit wallets.

## Required server-side environment variables

- ViaBTC: `VIABTC_API_KEY`, `VIABTC_API_SECRET`
- AntPool: `ANTPOOL_API_KEY`, `ANTPOOL_API_SECRET`, `ANTPOOL_USER_ID`
- Existing F2Pool: `F2POOL_API_TOKEN`, `F2POOL_MINING_USERNAME`

Never add these as `VITE_*` variables, commit them, put them in Supabase rows, or paste them into chat. Use the provider's read-only permission scopes. ViaBTC API access requires an IP whitelist. AntPool's API guide documents HMAC-SHA256 signatures and a monotonically increasing nonce.

## ViaBTC endpoints

Official API wiki: https://github.com/viabtc/viapool_api/wiki

- `GET https://www.viabtc.net/res/openapi/v1/hashrate?coin=BTC`
- `GET https://www.viabtc.net/res/openapi/v1/profit?coin=BTC`
- `GET https://www.viabtc.net/res/openapi/v1/wallet/payment/history?coin=BTC&limit=10`

These endpoints use `X-API-KEY`; the official API wiki marks the hashrate, profit-summary and payment-history endpoints as not requiring a request signature. The API key still requires the provider IP whitelist. The secret is retained server-side for future signed endpoints, but is not sent to the unsigned read endpoints.

## AntPool endpoints

Official API guide: https://v3.antpool.com/userApiGuide

- `POST /api/account.htm`
- `POST /api/hashrate.htm`
- `POST /api/workers.htm`
- `POST /api/paymentHistoryV2.htm`

The adapter uses HMAC-SHA256 over `userId + apiKey + nonce`, uppercase hexadecimal output, and strictly increasing nonces within a dashboard request. The documented coin allowlist is BTC, LTC, ETH and ZEC. Hashrate values from this API are reported in MH/s by the provider; the UI must preserve the provider unit.

## Data and money separation

Hashrate, workers, estimated income, unpaid pool balance and pool payout history are provider observations only. They are not member earnings, business revenue, a wallet balance or an entitlement to withdraw. A payout is only a reconciliation candidate until independently confirmed on the receiving chain/account and reviewed. Duplicate payout ingestion must be idempotent before any future accounting integration.

## Release gates

- Keep each provider `NOT_CONFIGURED` until server secrets exist and a real read-only check succeeds.
- Keep provider errors visible and independent.
- Never return API keys, secrets, full wallet addresses, or raw provider payloads to the browser.
- No scheduled synchronization, payout credit, mining contract sale or paid-hashrate purchase is enabled by this dashboard panel.
- Verify account ownership, read-only permission scopes, current provider documentation, Rwanda legal eligibility and actual compatible hardware before enabling live operations.
