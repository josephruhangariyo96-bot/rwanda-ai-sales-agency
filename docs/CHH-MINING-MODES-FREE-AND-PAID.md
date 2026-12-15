# Crypto Harvest Hub — separate free and paid mining modes

## Product requirement

The Mining home screen MUST present two distinct primary actions. They must never be combined into one ambiguous "Start Mining" action.

1. **Free Mining & Free Rewards** — route: `/crypto-harvest-hub/free`
2. **Paid Mining / Buy Hashrate** — route: `/crypto-harvest-hub/paid`

The two routes have separate eligibility, disclosures, provider records, payment flows and accounting. Both must be accessible on mobile and desktop.

## Mode 1 — Free Mining & Free Rewards

This screen must explain that a pool account alone does not create hashrate. True Proof-of-Work mining is enabled only when a compatible device or a verifiable, genuinely free hashrate source is connected and reports accepted shares. If neither exists, show `NOT_CONFIGURED` and do not show a Start Mining control that implies mining is active.

Provide separate catalogue filters:

- Verified no-purchase PoW mining opportunities (hardware/source requirements must be explicit).
- Airdrops.
- Faucets.
- Testnets.
- Quests and learn-and-earn.

Never label airdrops, faucets, testnets, quests, phone reward points or promotional claims as PoW mining. Each listing must show official source, last checked, Rwanda eligibility, KYC, wallet/network, costs (including gas), expiry, reward status and risk notes. No deposits or paid upgrades may appear in this free category.

Reward states: `DISCOVERED`, `SOURCE_VERIFIED`, `ELIGIBILITY_UNKNOWN`, `USER_ACTION_REQUIRED`, `CLAIM_SUBMITTED`, `REWARD_CONFIRMED`, `EXPIRED`, `REJECTED`. Points, test tokens, estimates and unclaimed allocations are not withdrawable balance. Credit only after independently verified receipt with asset, network, destination, amount, transaction reference and uniqueness checks.

## Mode 2 — Paid Mining / Buy Hashrate

Show only provider offers that have been verified as currently available. Each offer must display provider, mineable asset, algorithm, contract/hashrate unit, hashrate amount, duration, total price, electricity/hosting/maintenance charges, pool fees, payout method, minimum payout, cancellation/refund terms, country restrictions, KYC, risk disclosure and timestamp of last verification.

Before purchase, calculate a transparent estimate using current difficulty, network reward, pool fee, provider fee and electricity/hosting charges where available. Label it as an estimate, never a guaranteed return. Show break-even and downside scenarios when the inputs permit. If a critical input is missing or stale, disable checkout and explain why.

Checkout is a request flow until payment is independently verified. Do not activate a contract or credit mining rewards merely because a user uploaded a screenshot or submitted a payment reference. Admin/manual payment verification remains explicit unless a separately reviewed provider integration verifies it.

No purchase, deposit, subscription or wallet transaction may be initiated without the user's explicit confirmation. Never store wallet seed phrases or private keys.

## Merged mining

Display merged-mining rewards as additional eligible assets attached to a parent PoW hashrate, not as standalone free mining. The user must configure each required payout address on the provider, with correct mainnet/network validation. Display provider-supported parent/child asset pairs and thresholds from a dated official provider source. Do not assume all providers or algorithms support the same pairs.

## Provider integration and accounting

- Provider APIs begin read-only: account status, workers, accepted hashrate, payout history and health.
- Keep API secrets server-side; never expose them in browser bundles, logs, database rows readable by ordinary users, Git commits or chat.
- No fake workers, hashrate, accepted shares, payouts, balances or revenue.
- Telemetry is not a financial ledger. Credit rewards only from verified provider payout records and independently checked settlement evidence.
- Keep free-reward claims, paid contract payments, mining payouts, referral commissions and platform revenue in separate ledgers with idempotency and audit events.
- If provider credentials or hardware are not configured, show a clear setup state instead of simulated earnings.

## Minimum acceptance tests

1. Both primary buttons navigate to their own route and remain visibly distinct at mobile and desktop breakpoints.
2. Free catalogue cannot create paid checkout or silently charge a user.
3. Paid offers cannot be presented as free and checkout is disabled for unverified/stale offers.
4. No device/provider means no active hashrate or earnings are displayed.
5. Airdrop/testnet/quest/points records cannot enter the mining payout ledger.
6. Merged-mining child rewards require a configured supported parent pool and payout address.
7. Duplicate payout references cannot be credited twice.
8. UI clearly distinguishes estimated, pending, confirmed and withdrawable amounts.
9. Rwanda eligibility, KYC, fees and network are visible before user action.
10. All user-facing actions are keyboard accessible and usable on narrow Android screens.

## Release gate

This specification is not proof of a live provider, free hashrate, paid contract, payout, or production deployment. Keep both modes read-only/disabled where verified inputs and integrations are absent. Release only after implementation, security review, automated tests and staging verification.
