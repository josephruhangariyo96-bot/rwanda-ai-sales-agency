# Mining provider coverage and safe onboarding

Last reviewed: 2026-12-06. This is an operational reference, not a profitability recommendation.

## F2Pool support vs. dashboard API coverage

F2Pool's public support pages list many proof-of-work pools. The website supports logged-in mining accounts for BTC, LTC, ETC, BCH, CKB, ZEC, DASH, CFX, ETHW, ALEO, KAS, PRL and others. Pool support does **not** imply that every coin is available through the same API endpoints.

Official references:
- Pool support, algorithms and hardware guidance: https://f2pool.io/mining/support/
- Pool list, fees, payout schemes and thresholds (terms can change): https://f2pool.zendesk.com/hc/en-us/articles/360058887912-Mining-pools-info-payout-schemes-and-thresholds-at-f2pool
- F2Pool account overview and logged-in mining: https://f2pool.zendesk.com/hc/en-us/articles/360058558391-f2pool-website-overview
- API v2 documentation: https://www.f2pool.com/api_doc

## Current application integration

The Admin read-only integration supports the following API hashrate metrics selector:
- BTC (Bitcoin / SHA-256d)
- BCH (Bitcoin Cash / SHA-256)
- LTC (Litecoin / Scrypt)

It reads available account balance, income, hashrate and worker data. A missing endpoint or metric is displayed as unavailable; it must never be replaced with a fabricated zero or estimated payout.

The public F2Pool pool directory includes more coins than the current hashrate integration. Do not claim that KAS, ETC, ZEC, DASH, CFX, ETHW, CKB, ALEO, ALPH, SC or NEXA are integrated into the Admin hashrate API until each endpoint is implemented and tested against a real account. For these, direct users to the provider's own dashboard until a supported read API is confirmed.

## Hardware compatibility

| Coin / family | Algorithm | Typical compatible hardware |
|---|---|---|
| BTC | SHA-256d | SHA-256 ASIC |
| BCH | SHA-256 | SHA-256 ASIC |
| LTC | Scrypt | Scrypt ASIC |
| DOGE | Scrypt / AuxPoW | Commonly merged-mined with LTC using Scrypt ASICs |
| KAS | kHeavyHash | Compatible Kaspa ASIC |
| ETC | Etchash | Compatible GPU or Etchash ASIC |
| ZEC | Equihash | Compatible Equihash miner |

A miner must match the coin's algorithm. An ASIC is generally fixed to its algorithm; a BTC SHA-256 ASIC cannot mine Scrypt LTC. A phone-only session tracker is not a miner and must not show fabricated hashrate or rewards.

## Member onboarding and verification rules

1. Show coin, algorithm, required hardware class, pool link, provider fee and minimum payout only after checking the provider's current official page.
2. Ask the member to configure their own provider account and mining hardware. Never ask for a password, API token, seed phrase or private key in the app or chat.
3. Connect only a server-side API token with the minimum read permissions required. Do not request wallet, payout, withdrawal or account-management permissions.
4. Keep each member's mining account separate. A global daily check-in is activity tracking only; it is not proof of mining.
5. Credit rewards only from provider-confirmed account records and independently verifiable payout references. Never create estimated balances as withdrawable rewards.
6. Do not advertise cloud mining or rent hashrate as guaranteed income. Disclose fees, contract duration, counterparty risk, payout thresholds and loss scenarios.
7. Keep crypto promotion, custody, exchange, investment advice and member deposits disabled pending Rwanda legal review and any required licensing.

## Next engineering milestones

- Add a provider capability registry so each pool/coin explicitly declares supported metrics and API endpoints.
- Implement adapters only where official API documentation confirms endpoint coverage and a test account can verify the response.
- Add per-member provider account mapping with server-side secret storage and admin-only diagnostics.
- Add freshness timestamps and stale-data warnings; retain raw provider response metadata without storing secrets.
- Add reconciliation tests that compare dashboard balances with provider records and payout transaction references.
- Keep the existing BTC/BCH/LTC adapter read-only until these tests pass.
