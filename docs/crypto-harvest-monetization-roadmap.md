# Crypto Harvest Hub — monetization and compliance roadmap

Last reviewed: 2026-12-06

## Purpose
Build a trustworthy information and activity-tracking product. The platform must never fabricate mining, balances, hashrate, rewards, referrals, or payouts.

## Rwanda legal gate — do not monetize crypto promotions yet
Rwanda Law No. 023/2026 of 25 May 2026 regulates virtual-asset business. The official Gazette text includes a restriction on a legal entity carrying out marketing activity relating to a virtual asset or virtual-asset activity unless it is a licensed virtual-asset service provider or an approved issuer. CMA published draft implementing regulations in November 2026.

Until qualified Rwanda counsel and, where appropriate, CMA confirm the exact scope and any required authorization:
- Do not sell paid crypto listings, sponsored crypto placements, crypto advertising, token promotion, or campaign marketing.
- Do not charge users for access to crypto investment recommendations or offer brokerage, custody, exchange, transfer, or investment services.
- Do not accept user deposits or hold user crypto.
- Do not promise returns or pay members from new members' deposits.
- Keep crypto-specific subscriptions, affiliate/referral monetization, and paid lead generation disabled pending written legal review.
- Keep educational content neutral, risk-aware, source-linked, and clearly separate from recommendations. Even informational listings should be reviewed for whether they amount to promotion.

This document is an engineering risk control, not legal advice or a determination that the current product is exempt.

## Revenue priorities

### Phase 1 — monetize the general digital agency
Sell services that are not crypto-asset promotion:
1. Website and landing-page creation for ordinary businesses.
2. Social-media content production and management for non-crypto clients.
3. AI-assisted customer-support setup, lead capture, and CRM workflows.
4. Product catalog setup, local SEO, and business profile optimization.
5. Monthly reporting and maintenance retainers.

Every paid order must have a clear scope, price, delivery milestone, refund/cancellation terms, and recorded customer consent. Do not advertise these services to promote virtual assets.

### Phase 2 — build non-custodial product trust
- Public directory records need official source URL, last-checked date, country eligibility, costs, risks, reward conditions, and evidence status.
- Distinguish proof-of-work mining, pool dashboards, airdrops, testnets, faucets, and learn-and-earn.
- Label provider claims as unverified until checked; a listed coin is not necessarily mineable.
- A daily session records user activity only; it does not mine, claim, or create rewards.
- Claims stay pending until provider payment or on-chain evidence is independently verified.
- Withdrawal records remain requests until a real payment reference or transaction hash is recorded.

### Phase 3 — crypto-related revenue only after written clearance
If legal counsel/CMA confirms a permitted route or the company obtains required authorization, implement only the approved revenue model with:
- signed provider contracts and written permission for referrals/advertising;
- transparent sponsorship labels and published fee schedules;
- KYC/AML, sanctions screening, complaints handling, records retention, and risk disclosures as required;
- audited commission calculations and provider-confirmed settlements;
- payment controls, reconciliation, and user-consented withdrawal handling.

## F2Pool integration safeguards
- Use only the minimum API permissions needed to read balance, hashrate, and workers.
- Exclude wallet changes, payout threshold changes, withdrawals, and subaccount-management permissions.
- Use an IP whitelist where supported and keep the token in server-only environment variables.
- Never ask a user to paste API tokens, seed phrases, private keys, or passwords into chat or public forms.
- F2Pool account metrics are not proof that this platform itself is mining or that members are earning.

## Success measures
Track actual collected agency revenue, gross margin, delivery completion, refunds, qualified leads, customer retention, verified provider settlements, and support complaints. Do not use registered users, displayed balances, estimated mining income, or unverified referrals as revenue metrics.
