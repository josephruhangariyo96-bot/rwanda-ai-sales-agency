# Crypto Harvest Hub

Private, mobile-first crypto rewards and mining operations dashboard.

## Current scope
- Local-first dashboard for recording official airdrop, testnet, faucet, learn-and-earn and staking opportunities.
- Public wallet address book and withdrawal ledger.
- Proof-of-work electricity cost calculator.
- Safe local checks button; no automatic wallet signatures, claims, purchases or transfers.
- PWA manifest and service worker for install-to-home-screen/offline shell.

## Important safety limits
- This application does not mine cryptocurrency by itself.
- Phone CPU mining is generally not profitable for competitive proof-of-work networks.
- Not all cryptocurrencies are mineable.
- Sample/empty portfolio values are not real balances. Live values require verified read-only blockchain/provider APIs.
- Never collect seed phrases, private keys or wallet passwords. Use wallet software directly for signing.
- Withdrawals and swaps require a trusted provider integration and explicit user approval; none is enabled by default.

## Preview locally
Serve this folder over HTTP (not file://), for example:
`python -m http.server 8080`, then open `http://localhost:8080`.

## Android
After publishing on HTTPS with a stable domain:
1. Confirm the PWA manifest, icons and service worker work.
2. Configure Android Digital Asset Links (assetlinks.json) for the app signing certificate.
3. Build a Trusted Web Activity with Bubblewrap/Android tooling.
4. Sign the APK/AAB and test install/update flows on Android.
The repository currently contains a PWA shell, not a signed APK.

## Deployment
Deploy this folder as the root directory of the separate `crypto-harvest-hub` Vercel project. Use the `Other` framework preset (or automatic detection), no build command, and no output-directory override so Vercel serves `index.html` and the PWA assets directly. Keep it separate from the existing Rwanda AI Sales Agency project.