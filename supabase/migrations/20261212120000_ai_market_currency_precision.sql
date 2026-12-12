-- Preserve six decimal places for USDT amounts throughout AI Market.
-- RWF and fiat amounts remain valid with the same numeric type.
-- This migration changes precision only; it does not alter existing balances.

alter table public.orders
  alter column unit_price type numeric(20,6)
    using unit_price::numeric(20,6),
  alter column total_amount type numeric(20,6)
    using total_amount::numeric(20,6);

alter table public.marketplace_order_payments
  alter column amount type numeric(20,6)
    using amount::numeric(20,6);

alter table public.marketplace_platform_revenue
  alter column gross_received type numeric(20,6)
    using gross_received::numeric(20,6),
  alter column platform_revenue type numeric(20,6)
    using platform_revenue::numeric(20,6),
  alter column provider_settlement type numeric(20,6)
    using provider_settlement::numeric(20,6);

comment on column public.orders.total_amount is
  'Order total; supports six decimal places for USDT marketplace payments.';

comment on column public.marketplace_order_payments.amount is
  'Verified or pending payment amount; supports six decimal places for USDT.';

comment on column public.marketplace_platform_revenue.platform_revenue is
  'Recorded agency commission; supports six decimal places for USDT.';
