# AI Market Phase A implementation checklist

AI Market is a module of Rwanda AI Sales Agency. Keep one repository, one
canonical website and the existing agency order and payment flows.

## Current verified scope

- Public catalogue presents agency-managed digital service offers.
- Prospective sellers can submit an enquiry for administrator review.
- Input validators cover seller applications, product drafts and enquiries.
- The validators discard caller-supplied ownership and moderation fields.
- Independent seller storefronts, listing publication, multi-seller checkout,
  seller balances and automatic seller payouts are not enabled.

## Safe implementation sequence

1. Reconcile the production migration history under issue 106. Do not replay
   migrations based only on filenames or edit production history speculatively.
2. Build the additive marketplace schema in a disposable local Supabase
   environment, not production.
3. Add merchant profiles and memberships with explicit pending, approved,
   suspended and rejected states.
4. Add categories and listings with draft, submitted, approved, rejected,
   suspended and archived states.
5. Add order-item snapshots so each accepted order retains its agreed title,
   quantity, unit price, currency and seller at the time of purchase.
6. Add an append-only commission and settlement ledger. Use integer minor
   units and explicit currency codes; never accept client-computed balances.
7. Add seller payout requests as requests only. Admin review and verified
   transfer evidence are required before any payout is marked paid.
8. Add financial audit events with immutable references and idempotency keys.
9. Enable RLS on every exposed table and test anonymous, buyer, seller-member
   and admin access independently.
10. Expose writes only through authenticated server functions that derive
    user identity and seller membership from the trusted session.
11. Preserve the existing agency orders, order_items and payment_requests.
    Do not silently convert or reinterpret legacy agency orders.
12. Add integration tests for cross-seller access, price tampering, duplicate
    payment references, repeated ledger events, refunds and payout tampering.

## Required security rules

- A seller can only manage drafts belonging to a seller account they are
  authorized to represent.
- A buyer cannot choose a seller ID, set a listing's approval state, or alter
  the authoritative price at checkout.
- Only trusted server code can verify payments, write ledger entries or mark
  seller payouts as paid.
- Customer payments, seller liabilities, refunds, platform fees and realized
  platform revenue must remain separate in reporting.
- Manual MTN MoMo and USDT review remains the payment source of truth.
- Screenshots and user-submitted references are not proof of payment.
- Do not publish a listing until an administrator approves it.
- Do not enable multi-vendor checkout until split settlement and refund rules
  have passed the security and reconciliation tests.

## Release gates

Keep implementation work in Draft until the disposable database tests pass,
the migration plan is reviewed, and the exact commit passes formatting, lint,
tests and build. No production DDL, public seller launch, live checkout,
refund, payout or deployment is included in this phase.
