# Free crypto rewards — safe product scope

## Purpose

Provide a clearly separated directory of legitimate no-purchase crypto participation opportunities. This feature is not mining, does not promise rewards, and must not represent unconfirmed tokens as money.

## Opportunity categories

- **Mining:** Proof-of-Work activity backed by compatible hardware or a verifiable hashrate provider. A pool account alone is not mining.
- **Airdrops:** Token distributions announced by the issuing project. Eligibility, allocation and delivery are controlled by that project.
- **Faucets:** Small test or promotional token distributions, subject to limits and availability.
- **Testnets:** Participation in pre-release networks. Test tokens normally have no guaranteed monetary value.
- **Quests and learn-and-earn:** Tasks or educational activities with rewards only when the official provider confirms eligibility and completion.

Never label airdrops, faucets, testnets, quests or learn-and-earn as mining.

## Listing requirements

Every opportunity must include:

- Project and opportunity name.
- Category and supported asset/network, if applicable.
- Official project URL and official terms URL.
- Geographic eligibility, including Rwanda availability where known.
- KYC requirement, wallet/network requirements and any costs.
- Start/end dates or an explicit statement that dates are unconfirmed.
- Reward type and whether value is unknown, non-transferable, test-only or confirmed.
- Last-checked timestamp and source reviewer.
- Risk notes, including impersonation/phishing warnings.

Do not publish an opportunity unless its official source can be checked. Do not invent campaigns, reward amounts, deadlines or eligibility. Mark expired or unverified listings clearly and remove them from active recommendations.

## Wallet and user safety

- Never ask users for seed phrases, private keys, passwords, recovery codes or 2FA codes.
- Never require users to connect a wallet to an unverified domain.
- No deposits, purchase requirements or paid upgrades are allowed for a listing in the free-rewards category.
- Explain gas fees and other costs before a user starts an activity; a “free” token claim may still require network fees.
- Warn users that fake airdrops and faucet sites commonly imitate real projects.
- Use official project domains and independently verify announcements before listing.

## Accounting and reward status

Use explicit statuses such as `DISCOVERED`, `SOURCE_VERIFIED`, `ELIGIBILITY_UNKNOWN`, `USER_ACTION_REQUIRED`, `CLAIM_SUBMITTED`, `REWARD_CONFIRMED`, `EXPIRED` and `REJECTED`.

A task completion or screenshot is not proof of token receipt. Credit a user balance only after the asset is independently verified as received in the user's designated wallet or a properly controlled custody system, with asset, network, destination, amount, transaction reference and uniqueness checked. Do not count testnet tokens, points, estimates or unclaimed allocations as withdrawable funds.

## Automation boundaries

Automation may check official public announcements, validate URLs, flag expired listings and remind users of deadlines. It must not sign transactions, request secrets, make deposits, execute trades, or claim tokens on a user's behalf unless a separately reviewed and explicitly authorized integration supports that exact action.

## Release gate

Start with a read-only, admin-curated directory and manual source review. Do not add automatic reward crediting, paid promotion, custody or deposit flows as part of this feature. Test regional eligibility, phishing warnings, expiry handling, duplicate claims and ledger isolation before enabling it for members.
