# Referral ledger integrity audit

## Current repository finding

The application server action `createVerifiedReferralCommission` previously called the Supabase RPC `create_verified_referral_commission`. The reviewed migration history currently contains the audited status-transition function in `20261206160000_add_audited_referral_commission_review.sql`, but that migration does not define the commission-creation RPC.

Until the authoritative definition of that RPC and the commission table constraints are present in version-controlled migrations, the referral commission creation path is not fully auditable from this repository. The server action now explicitly fails closed after administrator authorization and does not call the missing RPC or accept commission inputs. Do not assume that a server-action call alone enforces referral eligibility or uniqueness.

## Required database invariants before enabling referral payouts

1. **No self-referrals:** reject a commission when the referrer user ID equals the referred user ID.
2. **Single referral attribution:** a referred account can have at most one immutable referring member; changing attribution after registration must not create a second commission.
3. **Verified qualifying event:** commission creation must reference a provider event or settled earning that is independently verified; pending telemetry, displayed hashrate, unpaid pool amounts, and user-entered claims are not eligible.
4. **Idempotency:** enforce a database unique constraint on the authoritative provider plus provider event ID (and the earning/claim identity where relevant). A retry must return the existing result or a safe duplicate response, never create another commission.
5. **Bounded calculation:** calculate commission amount in the database from the verified eligible base and a server-controlled rate; reject negative, zero, non-finite, over-limit, or unsupported-asset values. Do not trust a client-supplied commission rate or amount.
6. **No circular rewards:** referral commissions must not be calculated from referral commissions, bonuses, testnet balances, or other unverified credits.
7. **Admin review and settlement:** pending commissions require an auditable admin decision; paid status requires a real settlement reference and must be terminal. Admin status review is not itself proof that an external payment settled.
8. **Access control:** members may read only their own referral records; they must not insert, update, approve, reverse, or mark commissions paid directly.

## Release gate

Keep referral payouts disabled until the RPC implementation, table schema, row-level security policies, unique indexes, and contract tests prove the invariants above. Add tests against the actual migration definitions rather than tests that merely assert that a client wrapper calls an RPC.

This change disables the incomplete server-side creation path and adds a regression test. It does not create commissions, alter balances, execute payouts, change production database settings, or enable referral payouts.
