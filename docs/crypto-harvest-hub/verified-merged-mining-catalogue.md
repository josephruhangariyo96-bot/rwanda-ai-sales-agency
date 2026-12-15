# Crypto Harvest Hub: verified merged-mining reference

**Review date:** 2026-12-15  
**Provider covered:** f2pool only  
**Status:** informational reference; not a live provider integration, offer, contract, or payout guarantee.

This catalogue records provider-published combinations and explicitly flags source inconsistencies. It is not a claim that every cryptocurrency can be mined, that the listed rewards are available in every country, or that a user without mining hardware can earn these rewards.

## Provider-published merged-mining combinations

### Bitcoin (BTC)

The f2pool web merged-mining guide lists Fractal Bitcoin (FB), Hathor (HTR), Namecoin (NMC), Natcoin (NAT), and Elastos (ELA) as additional merged-mining networks. A valid mainnet payout address is required for each supported bonus asset.

### Litecoin (LTC)

The f2pool web guide lists Dogecoin (DOGE), Bellscoin (BELLS), Pepecoin (PEP), Luckycoin (LKY), Dingocoin (DINGO), and Soqucoin (SOQ).

**Source discrepancy — do not silently merge these lists:** f2pool's mining-updates page separately announces SHIC (Shibacoin) and JKC in LTC merged-mining updates, while the web guide and wallet-threshold article list SOQ and do not consistently list SHIC/JKC. Treat the exact currently active LTC bonus set, payout thresholds, and address formats as **provider-confirmation required** until f2pool's live account/payout settings and current official guide agree. Do not show an asset as currently payable based on an announcement headline alone.

### Pearl (PRL)

The f2pool web guide identifies Nockchain (NOCK) as a PRL merged-mining reward. Confirm current pool availability and payout conditions before use.

Merged mining reuses compatible proof-of-work work across supported chains. It does not mean unrelated coins or different consensus mechanisms can all be mined together.

## Conditions and limitations

- A working compatible miner or externally supplied hashrate is required to submit valid shares to a pool. A phone-only account or dashboard does not create hashrate.
- A separate payout address may be required for each merged reward. Missing an address can mean the corresponding bonus is forfeited rather than accumulated for later.
- Payout thresholds, payout schemes, fees, wallet/network compatibility, and country eligibility must be checked on the provider's current pages and account settings before displaying an opportunity as available.
- f2pool's December 9, 2026 guide lists NAT with BTC and a 5,000,000 NAT payout threshold; the separate wallet-threshold article does not list NAT. Keep NAT's current payout status flagged for provider confirmation.
- This document does not recommend buying hashrate or entering a cloud-mining contract. Expected revenue can be lower than electricity, hosting, hardware, pool, and other costs.
- Never ask members for seed phrases, private keys, or wallet passwords. Store public receive addresses only where necessary.
- Do not credit a member balance from estimated hashrate, session time, screenshots, or an unverified claim. Credit only after independent provider payout evidence or a verifiable on-chain transaction.
- Keep PoW mining separate from staking, airdrops, faucets, testnets, and learn-and-earn campaigns. Those are different activity types and must not be labelled as mining.
- A no-purchase reward campaign is not automatically mining, not necessarily withdrawable, and never a guaranteed income source.

## Official provider references

- [f2pool merged-mining guide](https://f2pool.zendesk.com/hc/en-us/articles/22972592277401-Web-Merged-mining-guide) — BTC, LTC, and PRL combinations, setup, payout notes, and address requirements.
- [f2pool merged-mining coin wallet addresses and thresholds](https://f2pool.zendesk.com/hc/en-us/articles/44614159451033-Merged-mining-coin-wallet-address-info-and-thresholds) — listed bonus-coin thresholds and wallet/trading-platform notes.
- [f2pool mining updates](https://f2pool.io/mining/updates/) — announcements including SHIC/JKC LTC updates; reconcile against current pool settings before operational use.
- [f2pool mining pools, fees, and payout thresholds](https://f2pool.zendesk.com/hc/en-us/articles/360058887912-Mining-pools-info-payout-schemes-and-thresholds-at-f2pool) — parent-pool details and payout terms.
- [f2pool support: hardware and hashrate](https://f2pool.io/mining/support/) — explains the need for mining hardware and valid submitted shares.

## Rwanda compliance release gate

Rwanda Law No. 023/2026 regulates virtual-asset business. The Official Gazette states that a legal entity may not operate a virtual-asset mining facility without authorization from the Regulatory Authority in collaboration with relevant authorities, and restricts marketing relating to virtual assets or virtual-asset activity to licensed virtual-asset service providers or approved issuers. Treat mining-facility operation, provider offers, paid-hashrate checkout, and virtual-asset marketing as disabled until the applicable legal and regulatory requirements are confirmed as satisfied. This catalogue is not legal advice.

Official source: [Official Gazette, Law No. 023/2026 (28 May 2026)](https://www.minijust.gov.rw/fileadmin/user_upload/Minijust/Official_gazettes_2/____2026_Igazeti_ya_Leta/____GICURASI-May-Mai/OG_n___Special_of_28.05.2026__Ubucuruzi_bw_Umutungno_koranabuhanga.pdf).

## Implementation requirements for Crypto Harvest Hub

1. Store provider, parent network, bonus network, algorithm/compatibility note, official source URL, last-reviewed date, payout threshold, fee, payout scheme, address format, and eligibility as separately reviewable fields.
2. Display provider and review date beside every listing. Expire or flag stale records for re-verification.
3. Label listings as **provider-supported merged mining**, not as free mining. A user still needs compatible hashrate.
4. Keep no-purchase opportunities (faucets, testnets, airdrops, learning campaigns) in separate categories with their own eligibility and payout verification.
5. Keep paid-hashrate checkout disabled until provider identity, contract terms, total costs, payout conditions, country eligibility, and applicable Rwanda regulatory requirements have been reviewed.

This is a documentation-only catalogue update. It does not change production data, provider accounts, wallets, balances, payments, or deployments.
