# Crypto Harvest Hub verified-profit withdrawal allocator

## Scope and safety boundary

This specification is for the existing Crypto Harvest Hub module inside Rwanda AI Sales Agency. It does not create a separate site, does not alter production balances, and does not treat free faucets, testnet tokens, estimates, hashrate telemetry, memberships, or contract purchase principal as cash income.

The production database currently records provider-evidenced mining profit settlements, but the settlement function leaves `net_profit_usd` null. Migration #454 deliberately removed settlement-time wallet/commission posting. The generic `wallet_submit_withdrawal` only reserves a general wallet balance and must not be reused as a mining-profit withdrawal because it would mix unrelated funds.

## Approved allocation policy

For each member-initiated withdrawal of verified, realized, withdrawable mining net profit:

- 5% of the selected eligible net-profit amount: the referred member's referrer.
- 15%: the platform owner revenue ledger.
- 80%: the member's payout amount.

These rates apply only to Crypto Harvest Hub mining-profit withdrawals. They do not apply to membership fees, contract purchases, deposits, marketplace transactions, faucets/testnet rewards, estimates, or telemetry. Marketplace seller-side fee remains a separate 20% on verified seller settlements only.

Fail closed if the member has no valid referral attribution, if the settlement lacks verified provider payout evidence, if net profit is not positive, or if any payout conversion quote is invalid. Never silently substitute the platform owner as a referrer.

## Required database design

1. Correct `admin_record_crypto_mining_profit_settlement` so it persists `net_profit_usd = gross_profit_usd - verified_costs_usd` after checking an activated provider-backed contract and a verified purchase payment. Keep the function evidence-only; it must not credit wallets or commissions.
2. Add a mining-specific withdrawal request table with immutable request reference, member, selected USD profit amount, referral recipient, 5% referral amount, 15% platform amount, 80% member amount, destination/currency/quote snapshot, status, reviewer and provider payout evidence.
3. Add allocation rows linking each withdrawal request to one or more `crypto_mining_profit_settlements` rows. This reserves source profit without changing the general wallet ledger.
4. Compute available profit per settlement as its persisted positive `net_profit_usd` minus allocations belonging to pending or paid withdrawal requests. Rejected/cancelled requests release their allocations.
5. Add a single transaction RPC for quote + submit. It must authenticate the caller, lock eligible settlement rows in deterministic order, enforce referral attribution and a stable idempotency key, check available balance, reserve allocation rows, and write referral/platform commission ledger records atomically.
6. Resolve the platform-owner recipient from an explicit owner setting/controlled admin configuration. Do not guess from arbitrary admin rows or hardcode a user UUID.
7. On admin approval/payment, require provider payout reference/evidence and atomically move the request and commission records to their paid states. On rejection/cancellation, reverse pending commissions and release reservations exactly once.
8. Keep member and admin-personal mining sources separate. Admin personal mining uses its own device, worker, payout-address and settlement source tables and must never enter member profit allocation.

## Required security controls

- All exposed tables have RLS enabled and explicit ownership/admin policies.
- Privileged functions use a fixed empty search_path, explicit auth.uid() checks, least-privilege EXECUTE grants, and no client-controlled member/referrer/owner IDs.
- A member can only read their own withdrawal requests and allocation summaries.
- Only an authorized admin can verify provider evidence, set payout status, or change owner commission configuration.
- Idempotency is tied to the withdrawal request UUID, not provider event IDs.
- Use row locks and a transaction so concurrent requests cannot allocate the same settlement twice.
- Preserve immutable audit history; never delete or rewrite paid allocations.

## Required tests before production migration

- Settlement stores net profit correctly; rejects negative/zero net, invalid evidence, inactive/unverified contracts and unverified payments.
- A member without referral attribution cannot submit a withdrawal.
- A valid request splits exact amounts at 5/15/80 and records all three shares.
- Membership, contract purchase, marketplace, deposit, faucet, testnet and telemetry rows cannot enter this allocator.
- Two concurrent requests cannot reserve the same settlement amount.
- Same idempotency key + same payload returns the original request; same key + different payload is rejected.
- Insufficient balance, stale conversion quote, malformed destination and invalid currency fail without partial writes.
- Admin rejection releases reserved profit and reverses pending commissions exactly once.
- Repeated admin payment callbacks cannot double-pay or duplicate commissions.
- RLS prevents member A from reading or mutating member B's settlements, requests or allocations.
- Admin personal mining settlements cannot be allocated to a member and member settlements cannot enter admin personal mining.
- Supabase security/performance advisors are reviewed; CI replay and pgTAP tests pass on a disposable database before production approval.

## Current verified blockers

- `crypto_mining_profit_settlements.net_profit_usd` is nullable and current admin settlement RPC does not populate it.
- There are currently zero mining profit settlements, zero member memberships, zero contract purchase requests and zero referral attribution rows in production. The allocator therefore cannot currently produce withdrawable mining profit.
- The existing wallet withdrawal RPC is general-wallet-only and has no 5/15/80 allocation.
- A production-safe implementation requires a migration and database tests. No production migration or wallet mutation is authorized by this specification.
