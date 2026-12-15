# Member earnings ledger — rollout notes

This migration creates an append-only, auditable earnings ledger and per-service commission rules.

## Guardrails
- AI Market retains its existing 20% owner/platform allocation, seeded only when no rule already exists.
- No universal 20% fee is applied to AI Africa Business Hub, AI World Studio, Crypto Harvest Hub, or other services. Those services have no enabled rule until their approved allocations are explicitly configured.
- Earnings are recorded only by trusted server-side code using the Supabase service role after independent payment verification and fulfillment. Authenticated clients cannot insert, update, delete, or execute the recording/reversal RPCs.
- Stable source event keys make retries idempotent. Reversals are compensating negative entries; ledger rows are never edited or deleted.
- The ledger is not a wallet and does not create deposits, withdrawable balances, or payouts. Manual MTN MoMo / USDT settlement remains separate and disabled pending operational and compliance review.

## Rollout dependencies
1. Rehearse after the existing production migration chain in a disposable Supabase database.
2. Add server-side calls only at verified payment + fulfilled-order boundaries. Do not call from browser code.
3. Test duplicate events, conflicting idempotency keys, commission arithmetic, role isolation, and single reversal behavior.
4. Build member/admin read-only views after the database acceptance tests pass.
5. Do not apply to production or enable payouts as part of this migration alone.

## Commission arithmetic
For each eligible event, the service's enabled rule is read and the platform allocation is rounded to 8 decimal places. Member share is gross collected amount less platform allocation. The rate and amounts are snapshotted into the ledger row so later rule changes do not rewrite history.
