begin;
select plan(18);

select ok(
  exists (
    select 1 from pg_class c
    join pg_index i on i.indexrelid=c.oid
    where c.oid = to_regclass('public.idx_crypto_mining_profit_settlements_verified_by')
      and i.indisvalid and i.indisready
  ),
  'idx_crypto_mining_profit_settlements_verified_by exists and is valid'
);

select ok(
  exists (
    select 1 from pg_class c
    join pg_index i on i.indexrelid=c.oid
    where c.oid = to_regclass('public.idx_crypto_mining_profit_withdrawal_requests_conversion_quote_id')
      and i.indisvalid and i.indisready
  ),
  'idx_crypto_mining_profit_withdrawal_requests_conversion_quote_id exists and is valid'
);

select ok(
  exists (
    select 1 from pg_class c
    join pg_index i on i.indexrelid=c.oid
    where c.oid = to_regclass('public.idx_crypto_mining_profit_withdrawal_requests_owner_user_id')
      and i.indisvalid and i.indisready
  ),
  'idx_crypto_mining_profit_withdrawal_requests_owner_user_id exists and is valid'
);

select ok(
  exists (
    select 1 from pg_class c
    join pg_index i on i.indexrelid=c.oid
    where c.oid = to_regclass('public.idx_crypto_mining_profit_withdrawal_requests_referrer_user_id')
      and i.indisvalid and i.indisready
  ),
  'idx_crypto_mining_profit_withdrawal_requests_referrer_user_id exists and is valid'
);

select ok(
  exists (
    select 1 from pg_class c
    join pg_index i on i.indexrelid=c.oid
    where c.oid = to_regclass('public.idx_crypto_mining_profit_withdrawal_requests_reviewed_by')
      and i.indisvalid and i.indisready
  ),
  'idx_crypto_mining_profit_withdrawal_requests_reviewed_by exists and is valid'
);

select ok(
  exists (
    select 1 from pg_class c
    join pg_index i on i.indexrelid=c.oid
    where c.oid = to_regclass('public.idx_marketplace_seller_products_reviewed_by')
      and i.indisvalid and i.indisready
  ),
  'idx_marketplace_seller_products_reviewed_by exists and is valid'
);

select ok(
  exists (
    select 1 from pg_class c
    join pg_index i on i.indexrelid=c.oid
    where c.oid = to_regclass('public.idx_marketplace_seller_settlements_order_id')
      and i.indisvalid and i.indisready
  ),
  'idx_marketplace_seller_settlements_order_id exists and is valid'
);

select ok(
  exists (
    select 1 from pg_class c
    join pg_index i on i.indexrelid=c.oid
    where c.oid = to_regclass('public.idx_marketplace_seller_settlements_paid_by')
      and i.indisvalid and i.indisready
  ),
  'idx_marketplace_seller_settlements_paid_by exists and is valid'
);

select ok(
  exists (
    select 1 from pg_class c
    join pg_index i on i.indexrelid=c.oid
    where c.oid = to_regclass('public.idx_marketplace_sellers_reviewed_by')
      and i.indisvalid and i.indisready
  ),
  'idx_marketplace_sellers_reviewed_by exists and is valid'
);

select ok(
  exists (
    select 1 from pg_class c
    join pg_index i on i.indexrelid=c.oid
    where c.oid = to_regclass('public.idx_member_memberships_plan_slug')
      and i.indisvalid and i.indisready
  ),
  'idx_member_memberships_plan_slug exists and is valid'
);

select ok(
  exists (
    select 1 from pg_class c
    join pg_index i on i.indexrelid=c.oid
    where c.oid = to_regclass('public.idx_module_owner_commission_rules_updated_by')
      and i.indisvalid and i.indisready
  ),
  'idx_module_owner_commission_rules_updated_by exists and is valid'
);

select ok(
  exists (
    select 1 from pg_class c
    join pg_index i on i.indexrelid=c.oid
    where c.oid = to_regclass('public.idx_orders_marketplace_product_id')
      and i.indisvalid and i.indisready
  ),
  'idx_orders_marketplace_product_id exists and is valid'
);

select ok(
  exists (
    select 1 from pg_class c
    join pg_index i on i.indexrelid=c.oid
    where c.oid = to_regclass('public.idx_owner_mining_devices_created_by')
      and i.indisvalid and i.indisready
  ),
  'idx_owner_mining_devices_created_by exists and is valid'
);

select ok(
  exists (
    select 1 from pg_class c
    join pg_index i on i.indexrelid=c.oid
    where c.oid = to_regclass('public.idx_wallet_conversion_quotes_created_by')
      and i.indisvalid and i.indisready
  ),
  'idx_wallet_conversion_quotes_created_by exists and is valid'
);

select ok(
  exists (
    select 1 from pg_class c
    join pg_index i on i.indexrelid=c.oid
    where c.oid = to_regclass('public.idx_wallet_withdrawal_requests_conversion_quote_id')
      and i.indisvalid and i.indisready
  ),
  'idx_wallet_withdrawal_requests_conversion_quote_id exists and is valid'
);

select ok(
  exists (
    select 1 from pg_class c
    join pg_index i on i.indexrelid=c.oid
    where c.oid = to_regclass('public.idx_marketplace_order_payments_order_id')
      and i.indisvalid and i.indisready
  ),
  'idx_marketplace_order_payments_order_id exists and is valid'
);

select ok(
  exists (
    select 1 from pg_class c
    join pg_index i on i.indexrelid=c.oid
    where c.oid = to_regclass('public.idx_orders_marketplace_seller_id')
      and i.indisvalid and i.indisready
  ),
  'idx_orders_marketplace_seller_id exists and is valid'
);

select ok(
  exists (
    select 1 from pg_class c
    join pg_index i on i.indexrelid=c.oid
    where c.oid = to_regclass('public.idx_owner_commission_ledger_member_user_id')
      and i.indisvalid and i.indisready
  ),
  'idx_owner_commission_ledger_member_user_id exists and is valid'
);

select * from finish();
rollback;
