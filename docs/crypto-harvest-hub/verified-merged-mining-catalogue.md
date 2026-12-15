# Crypto Harvest Hub: verified merged-mining reference

**Review date:** 2026-12-15  
**Provider covered:** f2pool only  
**Status:** informational reference; not a live provider integration, offer, contract, or payout guarantee.

This catalogue records only combinations explicitly documented by f2pool. It is not a claim that every cryptocurrency can be mined, that the listed rewards are available in every country, or that a user without mining hardware can earn these rewards.

## Current f2pool merged-mining combinations

| Parent mining network | Additional merged-mining networks                                                   | Important qualification                                                                     |
| --------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Bitcoin (BTC)         | Fractal Bitcoin (FB), Hathor (HTR), Namecoin (NMC), Elastos (ELA), Natcoin (NAT)    | Add a valid mainnet payout address for each bonus asset in f2pool payout settings.          |
| Litecoin (LTC)        | Dogecoin (DOGE), Bellscoin (BELLS), Pepecoin (PEP), Luckycoin (LKY), Dingocoin (DINGO), Soqucoin (SOQ) | Rewards follow the provider's stated payout scheme and thresholds. |
| Pearl (PRL)           | Nockchain (NOCK)                                                                    | Provider documentation identifies NOCK as a PRL merged-mining reward.                      |

Merged mining reuses compatible proof-of-work work across supported chains. It does not mean unrelated coins or different consensus mechanisms can all be mined together.

## Conditions and limitations

- A working compatible miner or externally supplied hashrate is required to submit valid shares to a pool. A phone-only account or dashboard does not create hashrate.
- f2pool's documentation says a separate payout address is required for each merged reward. Missing an address can mean the corresponding bonus is forfeited rather than accumulated for later.
- Payout thresholds, payout schemes, fees, wallet/network compatibility, and country eligibility must be checked on the provider's current pages before displaying an opportunity as available.
- The provider's December 9, 2026 guide lists NAT with BTC and gives a 5,000,000 NAT payout threshold. The separate wallet-threshold article does not list NAT, so this value must be rechecked with f2pool before being used operationally.
- This document does not recommend buying hashrate or entering a cloud-mining contract. Expected revenue can be lower than electricity, hosting, hardware, pool, and other costs.
- Never ask members for seed phrases, private keys, or wallet passwords. The Hub should store public receive addresses only where necessary.
- Do not credit a member balance from estimated hashrate, session time, screenshots, or an unverified claim. Credit only after independent provider payout evidence or a verifiable on-chain transaction.
- Keep PoW mining separate from staking, airdrops, faucets, testnets, and learn-and-earn campaigns. Those are different activity types and must not be labelled as mining.

## Official provider references

- [f2pool merged-mining guide](https://f2pool.zendesk.com/hc/en-us/articles/22972592277401-Web-Merged-mining-guide) — current BTC, LTC, and PRL combinations, setup, payout notes, and address requirements.
- [f2pool merged-mining coin wallet addresses and thresholds](https://f2pool.zendesk.com/hc/en-us/articles/44614159451033-Merged-mining-coin-wallet-address-info-and-thresholds) — listed bonus-coin thresholds and wallet/trading-platform notes.
- [f2pool mining pools, fees, and payout thresholds](https://f2pool.zendesk.com/hc/en-us/articles/360058887912-Mining-pools-info-payout-schemes-and-thresholds-at-f2pool) — parent-pool details and payout terms.
- [f2pool support: hardware and hashrate](https://f2pool.io/mining/support/) — explains the need for mining hardware and valid submitted shares.

## Implementation requirements for Crypto Harvest Hub

1. Store provider, parent network, bonus network, algorithm/compatibility note, official source URL, last-reviewed date, payout threshold, fee, payout scheme, address format, and eligibility as separately reviewable fields.
2. Display the provider and the review date beside every listing. Expire or flag stale records for re-verification.
3. Label listings as **provider-supported merged mining**, not as free mining. A user still needs compatible hashrate.
4. Keep no-purchase opportunities (faucets, testnets, airdrops, learning campaigns) in separate categories with their own eligibility and payout verification.
5. Keep paid-hashrate checkout disabled until provider identity, contract terms, total costs, payout conditions, country eligibility, and applicable Rwanda regulatory requirements have been reviewed.

This is a documentation-only catalogue proposal. It does not change production data, provider accounts, wallets, balances, payments, or deployments.
