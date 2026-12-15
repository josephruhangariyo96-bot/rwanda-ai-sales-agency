# Free crypto rewards — safe product scope

## Purpose

Provide a clearly separated directory of legitimate no-purchase crypto
participation opportunities. This feature is not mining, does not promise
rewards, and must not represent unconfirmed tokens as money.

## Opportunity categories

- **Mining:** Proof-of-Work activity backed by compatible hardware or a
  verifiable hashrate provider. A pool account alone is not mining. - **Merged
  mining:** Additional eligible Proof-of-Work rewards earned from the same
  compatible parent-pool hashrate. It still requires real parent-pool hashrate
  and any required payout addresses. - **Airdrops:** Token distributions
  announced by the issuing project. Eligibility, allocation and delivery are
  controlled by that project. - **Faucets:** Small test or promotional token
  distributions, subject to limits and availability. - **Testnets:**
  Participation in pre-release networks. Test tokens normally have no guaranteed
  monetary value. - **Quests and learn-and-earn:** Tasks or educational
  activities with rewards only when the official provider confirms eligibility
  and completion.

Never label airdrops, faucets, testnets, quests or learn-and-earn as mining.
Never describe merged-mining bonuses as free money or as independent mining
without parent hashrate.

## Provider-verified mining and merged-mining catalogue

Source review date: 2026-12-15. This is a provider capability catalogue, not a
promise of profitability, eligibility, or available hashrate. Confirm the
provider's live pool page, terms, network, payout threshold and wallet
requirements before enabling any listing.

### F2Pool

- Direct Proof-of-Work pool catalogue includes BTC, BCH, LTC, ETC, ZEC, DASH,
  CFX, DCR, HNS, KDA, CKB, ALEO, ALPH, KAS, and other listed assets. The exact
  supported list and pool status can change; read the provider's current pool
  catalogue rather than hard-coding a permanent global list. - BTC merged rewards
  documented in F2Pool's current December 9, 2026 merged-mining guide: HTR, NMC,
  ELA, FB and NAT. - LTC merged rewards documented in that current guide: DOGE,
  BELLS, PEP, LKY, DINGO and SOQ. - PRL merged reward documented in that current
  guide: NOCK. - CRC (CraftCoin) appears in an older F2Pool announcement dated
  April 5, 2025 as an LTC merged reward with a 1 CRC payout threshold. However,
  CRC is absent from the newer December 9, 2026 merged-mining guide and
  wallet-threshold list. Therefore CRC is **not in the current supported
  catalogue** and must remain `LEGACY_SOURCE_CONFLICT` until F2Pool confirms
  current availability in writing or in live account settings. Do not advertise
  CRC as currently enabled. - Each currently supported merged reward requires its
  own supported payout address to be configured and activated. Thresholds and
  payout schemes differ by asset. - The F2Pool API implementation currently
  available in this repository is read-only and has a narrower currency/hashrate
  coverage than the provider's entire pool catalogue. Do not imply that every
  listed asset is already integrated into the dashboard.

Official sources: - https://f2pool.io/mining/support/ -
https://f2pool.zendesk.com/hc/en-us/articles/22972592277401-Web-Merged-mining-guide
-
https://f2pool.zendesk.com/hc/en-us/articles/44614159451033-Merged-mining-coin-wallet-address-info-and-thresholds
-
https://f2pool.zendesk.com/hc/en-us/articles/44886920102681-f2pool-adds-CRC-to-LTC-merged-mining

### ViaBTC

- Direct pools documented by ViaBTC: BTC, BCH, LTC, ZEC, DASH and KAS. - BTC
  merged rewards documented by ViaBTC: NMC and FB. - LTC merged rewards
  documented by ViaBTC: DOGE, BELLS, PEP and DINGO. - Merged rewards require
  compatible active parent-pool hashrate; reward amounts vary with pool scheme
  and contribution.

Official sources: -
https://www.viabtc.com/en/blog/Mining-what-coins-can-you-mine-on-viabtc-complete-supported-coins-guide-846
-
https://support.viabtc.com/hc/en-us/articles/7207416775951-What-is-Merged-Mining
-
https://support.viabtc.com/hc/en-us/articles/11477430615439-LTC-Merged-Mining-Coins-Mining-Tutorial

### AntPool and other providers

- Do not list merged rewards as supported until an official provider source
  confirms the exact parent pool, algorithm, reward asset, wallet setup and
  payout terms. - Any future API adapter must allowlist read-only account,
  hashrate, worker and payout-history endpoints. Do not enable wallet changes,
  withdrawals, payout-threshold changes or other account mutations.

## Listing requirements

Every opportunity must include:

- Project and opportunity name. - Category and supported asset/network, if
  applicable. - Official project URL and official terms URL. - Geographic
  eligibility, including Rwanda availability where known. - KYC requirement,
  wallet/network requirements and any costs. - Start/end dates or an explicit
  statement that dates are unconfirmed. - Reward type and whether value is
  unknown, non-transferable, test-only or confirmed. - Last-checked timestamp and
  source reviewer. - Risk notes, including impersonation/phishing warnings.

Do not publish an opportunity unless its official source can be checked. Do not
invent campaigns, reward amounts, deadlines or eligibility. Mark expired or
unverified listings clearly and remove them from active recommendations.

## Wallet and user safety

- Never ask users for seed phrases, private keys, passwords, recovery codes or
  2FA codes. - Never require users to connect a wallet to an unverified domain. -
  No deposits, purchase requirements or paid upgrades are allowed for a listing
  in the free-rewards category. - Explain gas fees and other costs before a user
  starts an activity; a “free” token claim may still require network fees. - Warn
  users that fake airdrops and faucet sites commonly imitate real projects. - Use
  official project domains and independently verify announcements before listing.

## Accounting and reward status

Use explicit statuses such as `DISCOVERED`, `SOURCE_VERIFIED`,
`ELIGIBILITY_UNKNOWN`, `USER_ACTION_REQUIRED`, `CLAIM_SUBMITTED`,
`REWARD_CONFIRMED`, `EXPIRED` and `REJECTED`.

A task completion or screenshot is not proof of token receipt. Credit a user
balance only after the asset is independently verified as received in the user's
designated wallet or a properly controlled custody system, with asset, network,
destination, amount, transaction reference and uniqueness checked. Do not count
testnet tokens, points, estimates or unclaimed allocations as withdrawable funds.

Mining telemetry (workers, hashrate, estimated income and pool balance) must
remain separate from the reward ledger, member wallet, referral commissions and
marketplace revenue. Never convert a hashrate estimate or pool dashboard balance
into a withdrawable user balance. A pool payout must be independently reconciled
before any reward ledger credit.

## Automation boundaries

Automation may check official public announcements, validate URLs, flag expired
listings and remind users of deadlines. It must not sign transactions, request
secrets, make deposits, execute trades, or claim tokens on a user's behalf unless
a separately reviewed and explicitly authorized integration supports that exact
action.

Provider integrations must keep credentials server-side, use least-privilege
read-only scopes, enforce admin authorization, redact secrets from logs, and fail
closed when credentials or provider responses are missing, stale or invalid.

## Release gate

Start with a read-only, admin-curated directory and manual source review. Do not
add automatic reward crediting, paid promotion, custody or deposit flows as part
of this feature. Test regional eligibility, phishing warnings, expiry handling,
duplicate claims and ledger isolation before enabling it for members.
