# Crypto Harvest Hub — legacy static prototype

> **Canonical production location:** Crypto Harvest Hub is a module of Rwanda AI Sales Agency. The production application lives in the main TanStack Start app at `/crypto-harvest-hub`, with its authenticated member dashboard at `/crypto`. It shares the Agency repository, Vercel production project, and Supabase project.

This directory (`crypto-harvest-hub/`) is an older standalone HTML/JavaScript PWA prototype retained for reference. It is **not** the canonical production application and must not be deployed as a separate production site or used to replace the Agency module. The standalone Vercel project is intentionally not part of the canonical deployment.

## Prototype scope

- Local-first dashboard for recording official airdrop, testnet, faucet, learn-and-earn and staking opportunities.
- Public wallet address book and withdrawal ledger.
- Proof-of-work electricity cost calculator.
- PWA manifest and service worker for install-to-home-screen/offline shell.

## Important safety limits

- This prototype does not mine cryptocurrency by itself.
- Phone CPU mining is generally not profitable for competitive proof-of-work networks.
- Not all cryptocurrencies are mineable.
- Sample/empty portfolio values are not real balances. Live values require verified read-only blockchain/provider APIs.
- Never collect seed phrases, private keys or wallet passwords. Use wallet software directly for signing.
- Withdrawals and swaps require a trusted provider integration and explicit user approval; none is enabled by default.
- Never credit estimated hashrate, estimated rewards, or unverified provider telemetry as withdrawable earnings.

## Development

For changes to the live Crypto Harvest Hub, work in the main application source under `src/routes/crypto-harvest-hub.tsx`, `src/routes/_authenticated/crypto.tsx`, and the relevant server-only modules under `src/lib/`.

This legacy prototype can be previewed locally for reference by serving this folder over HTTP (not `file://`), for example:

```sh
python -m http.server 8080
```

Then open `http://localhost:8080`. A local preview does not represent the live member dashboard or prove that any provider, wallet, payment, or mining integration is operational.
