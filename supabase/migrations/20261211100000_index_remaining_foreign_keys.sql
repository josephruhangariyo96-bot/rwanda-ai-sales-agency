-- Cover the remaining foreign-key lookups reported by the Supabase performance advisor.
-- These indexes improve joins and parent-row delete/update checks without changing data.
create index if not exists crypto_mining_purchase_requests_reviewed_by_idx
  on public.crypto_mining_purchase_requests (reviewed_by);

create index if not exists marketplace_order_payments_verified_by_idx
  on public.marketplace_order_payments (verified_by);

create index if not exists marketplace_platform_revenue_confirmed_by_idx
  on public.marketplace_platform_revenue (confirmed_by);

create index if not exists marketplace_platform_revenue_order_id_idx
  on public.marketplace_platform_revenue (order_id);
