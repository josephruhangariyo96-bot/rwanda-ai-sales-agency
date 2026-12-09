# Crypto Harvest Hub — Mining and commission model

## Product intent

Crypto Harvest Hub is one module inside Rwanda AI Sales Agency. It must support two clearly separated earning paths:

1. **Owner-operated mining:** the platform owner may connect personally owned hardware or an independently verified mining-provider account. Only measured hashrate/work and provider-confirmed payouts count as mining results.
2. **Member mining:** members may connect their own eligible hardware or an explicitly disclosed third-party mining service, subject to device, region, provider and network eligibility. A member's dashboard must distinguish estimated rewards from confirmed, withdrawable rewards.

The platform may earn an operator/referral commission from eligible, actually realized member mining proceeds only where the provider terms and applicable law permit it and the member has accepted clear terms.

## Owner/admin mining, referral and revenue destinations

- The owner/admin account may have a **zero platform service fee** for its own mining dashboard, mining telemetry and eligible referral-commission tracking. This is a platform-fee waiver only; it does not make hardware, electricity, hosting, pool fees, network fees, taxes or third-party provider services free.
- Owner-operated mining must use hardware or a provider account actually controlled by the owner, with the same evidence, cost accounting and payout verification as any member operation. Admin status must never create fabricated hashrate, rewards or provider payouts.
- The owner/admin may receive a disclosed referral/operator commission without paying a platform fee on that commission. It can accrue only from eligible, provider-confirmed **net proceeds actually received** from referred members, after agreed costs and only where provider terms and applicable law allow it. No commission is earned merely because someone registers, deposits, buys a plan or invites another person.
- Revenue routing must be explicit and auditable. Configure separate owner-controlled payout destinations for (a) owner-operated mining proceeds, (b) earned operator/referral commissions, and (c) other platform business revenue. Never silently redirect member-owned mining proceeds or member withdrawals to the owner.
- Store only public receiving identifiers/addresses and destination labels where appropriate. Never store wallet seed phrases, private keys, exchange passwords or account login credentials. Verify destination ownership/control using a safe, non-custodial method and require admin confirmation before enabling any payout route.
- A payout destination is a routing preference, not evidence that money was sent. Mark revenue as received/paid only after matching provider or bank/payment-rail evidence, amount, asset, destination and immutable transaction reference. Keep member funds and owner revenue in separate ledgers and accounts.
- Admin fee waivers and owner commission terms must be visible in the admin policy and member disclosures; they must not change the member's agreed rate or net payout calculation retroactively.

## Critical distinctions

- A coin's market price or market capitalization does not make it mineable. Mining opportunities must use a proof-of-work/network consensus source and a supported algorithm. Staking, lending, airdrops, testnets and faucets are separate opportunity types and must never be labelled mining.
- A high-priced coin is not necessarily profitable to mine. Profit depends on algorithm and hashrate, network difficulty, block reward, pool fees, hardware cost/depreciation, electricity, hosting/cloud fees, downtime, payout threshold, network fees, price volatility and jurisdiction.
- Never promise a fixed daily return, guaranteed profit, or a guaranteed USD amount.
- Do not sell imaginary hashrate, fabricate balances, credit rewards from client telemetry, or represent a dashboard estimate as a payout.
- Never pay old members from new members' deposits or recruitments. Referral commissions must not be funded by member deposits, account top-ups, or new-member fees.

## Accounting model

Maintain separate, append-only records for:

- observed device/provider telemetry (hashrate, accepted/rejected shares, uptime, timestamps, provider event identifiers);
- estimated rewards (clearly marked estimates; non-withdrawable);
- provider-confirmed gross mining rewards;
- actual provider, pool, hosting, electricity and network costs;
- realized net proceeds after costs;
- operator/referral commission accruals;
- member payable balances and completed payouts;
- reversals, disputes and audit events.

A telemetry event must never directly credit a member's financial balance. Financial entries must be idempotent by provider + immutable provider event ID, reconcile to provider statements/payout evidence, and preserve the original record when corrected. Corrections use linked reversal/adjustment entries, not destructive edits.

## Commission rules

1. Show the commission rate, calculation basis, timing, asset, costs deducted, eligibility, caps, reversals and payout minimum in plain language before a member joins or refers anyone.
2. Calculate commission only on a referred member's **realized, provider-confirmed net mining proceeds** after disclosed eligible costs, not on deposits, purchases, account balance, estimated rewards, gross hashrate, referrals alone or unverified claims.
3. The commission rate is an explicitly approved configuration, never inferred from client input. The member cannot set their own referrer or commission rate.
4. Use immutable provider event IDs and database uniqueness/idempotency to prevent duplicate commission accruals.
5. Reverse or hold commissions if the underlying provider payout is reversed, disputed, fraudulent or not actually received.
6. Do not mark a commission paid until an actual transfer is completed and a valid transaction/provider reference is recorded and reconciled.
7. Keep the platform owner's own mining proceeds separate from commissions earned as operator/referrer.
8. Do not activate commissions until provider contracts allow referral revenue, terms and privacy notices are approved, accounting/tax treatment is reviewed, and end-to-end tests pass.

## Provider and coin verification

For each candidate mining network/provider, store and review:

- official project/network documentation and official provider domain;
- proof-of-work algorithm, network and supported hardware;
- official pool/API documentation and read-only credentials where possible;
- provider identity, service terms, geographic availability and withdrawal terms;
- current block reward, difficulty/hashrate source and payout threshold;
- all fees, electricity/hosting assumptions, minimum contract term and cancellation terms;
- independently verifiable payout evidence and event identifiers;
- date last checked, reviewer and verification status.

Use an allowlist. A provider must remain pending/unverified until independently checked. A listing price feed is not proof that mining is possible or profitable. Do not ask members to send private keys, seed phrases or exchange passwords.

## Required dashboard labels

- **Observed:** provider/device telemetry only; not money.
- **Estimated:** indicative reward calculation; not payable.
- **Confirmed:** provider statement/event verified.
- **Net realized:** proceeds received less disclosed eligible costs.
- **Commission pending:** calculated but not yet approved/settled.
- **Payable:** approved amount available under payout policy.
- **Paid:** actual transfer reconciled with transaction reference.
- **Reversed/disputed:** amount excluded from payable totals pending resolution.

Display the calculation inputs, data source, timestamp, fees, conversion rate and uncertainty next to estimates. Use USD conversion as a reference quote only; preserve the original coin amount and transaction reference.

## Safety and release gates

- No production database migration or payout code until the existing Supabase migration-history reconciliation is complete.
- Build schema changes and tests against local/disposable Supabase first; do not create a paid Supabase branch.
- Enforce server-side authentication, owner/member isolation, RLS, admin-only provider verification, rate limits, audit logs and strict input validation.
- Test forged member/referrer IDs, duplicate provider events, replayed webhooks, altered commission rates, fake payout references, provider reversals, negative/overflow amounts, rounding, currency mismatch, wallet ownership and cross-member access.
- Keep provider secrets server-side. Prefer read-only provider APIs; payout APIs remain disabled until separately reviewed and explicitly approved.
- Members use wallets they control. Never collect seed phrases or private keys. Disclose custody arrangements and withdrawal risks.
- Do not start device mining without explicit member consent, clear resource/energy disclosure, device compatibility checks and a visible stop/revoke control.
- Obtain qualified legal/accounting review for Rwanda and every target market before offering pooled mining, custody, investment-like contracts, commissions or cross-border payouts.

## Initial implementation sequence

1. Read-only provider and proof-of-work opportunity registry with evidence and last-verified timestamps.
2. Member device/provider connection and telemetry, with explicit consent and revoke controls.
3. Estimate-only profitability calculator using transparent inputs and sensitivity ranges.
4. Reconciliation pipeline for provider-confirmed reward events and costs.
5. Ledger and member statement tests in local/disposable Supabase.
6. Commission accrual on verified net realized proceeds, with approval queue and reversals.
7. Payout reconciliation only after legal, provider, security and operational gates are met.

Until those gates pass, Crypto Harvest Hub remains informative/read-only and must not claim that members or the owner are earning mining income.
