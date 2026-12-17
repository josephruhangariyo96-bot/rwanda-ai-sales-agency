-- Cover the verified_by foreign key used for audit ownership and admin review queries.
-- Keep this migration additive and idempotent; do not remove existing indexes.
create index if not exists module_verified_revenue_events_verified_by_idx
  on public.module_verified_revenue_events (verified_by);
