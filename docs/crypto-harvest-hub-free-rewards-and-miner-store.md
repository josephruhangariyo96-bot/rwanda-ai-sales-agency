# Crypto Harvest Hub: Free Rewards and Mining Machine Marketplace

Status: implementation specification; not a claim that mining, rewards, or machine sales are live.

## Product areas

Add two clearly separated member-facing areas to Crypto Harvest Hub:

1. **Free Mining & Rewards**
2. **Mining Machines Store**

Do not present these as the same activity. A free rewards program is not proof of cryptocurrency mining.

## 1. Free Mining & Rewards

- Allow members to enroll in free, clearly described activities (for example, learning tasks, verified referrals, promotional campaigns, or sponsor-funded reward campaigns).
- Show the exact task, eligibility, reward amount or points, limits, expiry, and verification status before a member participates.
- Use a server-side, append-only reward ledger with unique event/idempotency keys; prevent duplicate claims and self-referral abuse.
- Keep pending, approved, rejected, and paid states distinct. Admin approval alone must not create cash value unless the campaign has a real funded source.
- Show points separately from withdrawable USDT or fiat. Points are not money and cannot be withdrawn unless a documented funded conversion rule exists.
- Do not simulate hash rate, mining balances, pool payouts, or guaranteed earnings. Never call a task/reward campaign "real mining".
- If actual mining is later enabled, require a registered device, owner pairing, provider account/worker identity, independently verified accepted shares or pool payout evidence, and a separate reconciliation step before any wallet credit.
- Rate-limit enrollment and claims; log admin actions and reversals; require a reason for reversals.

## 2. Mining Machines Store

- Add a catalog for ASIC miners and related equipment (power supplies, cooling, electrical protection, cabling, and networking).
- Store product name, manufacturer, model, supported algorithm/coin, power draw, hashrate, condition (new/used), seller, stock status, currency, price, warranty, shipping estimate, import/tax disclaimer, and last-verified timestamp.
- Product listings and prices must be admin-managed or supplied by a trusted seller feed. Do not hard-code stale prices or imply that a vendor has stock without verification.
- Provide external seller links and a clear notice that availability, shipping to Rwanda, customs duties, and warranty must be confirmed with the seller before payment.
- Initially treat the store as a product discovery/referral catalog, not an escrow or payment processor. Do not collect machine purchase funds until seller settlement, refunds, disputes, consumer disclosures, and applicable Rwanda legal requirements have been reviewed.
- Include a pre-purchase calculator that estimates electricity use and operating cost from user-entered local tariff and device wattage. Clearly label all outputs as estimates; do not promise profitability.

## 3. Pool integrations

Keep F2Pool, ViaBTC, and AntPool read-only until each provider's authentication and data are tested against the user's real pool account. Show connection status and last successful sync. Pool dashboard balances, estimated profit, hashrate, and payment history are telemetry only; they must not directly credit member wallets or owner commissions. Credit only after independently verified settlement and reconciliation.

## 4. Owner commission and access control

- Preserve the configured 20% owner commission basis: **20% of net agency revenue actually received after seller/provider settlement**, not 20% of gross customer payment.
- Reward points, free promotional rewards, deposits, member-to-member transfers, refunds, pool estimates, machine list prices, and unverified payment proofs are not commissionable revenue.
- Record a commission only from a verified, idempotent agency-revenue settlement event. Keep source module, event ID, currency, net basis, calculation, and settlement reference in the immutable audit trail.
- Gate the feature through the existing member module-access controls; admins retain the documented admin bypass. Members without the assigned module must not access its server functions.

## 5. Legal, security, and launch gates

- Obtain Rwanda legal/compliance review before selling mining contracts, pooling customer funds, promising mining returns, or operating a virtual-asset service.
- Keep provider credentials server-side only; never expose secrets to the browser or logs.
- Enforce RLS, authenticated ownership checks, admin-only catalog/reward configuration, rate limits, idempotency, audit logs, and tests for duplicate claims, unauthorized access, reversals, and settlement reconciliation.
- Feature flags should keep rewards, store checkout, and wallet conversion disabled until their respective funding, compliance, and security gates pass.

## Acceptance criteria

- Members can see the two separate areas and their module access is enforced server-side.
- Free activities clearly distinguish points/rewards from mining and from withdrawable funds.
- Duplicate task claims cannot create duplicate ledger entries.
- No unverified pool metric or payment proof changes a wallet balance or commission ledger.
- Machine listings show a verification timestamp and seller link; no unverified stock or fixed price is asserted.
- Store purchases and paid mining contracts remain disabled until legal and settlement reviews pass.
- CI covers authorization, RLS, idempotency, ledger integrity, and commission exclusions.
