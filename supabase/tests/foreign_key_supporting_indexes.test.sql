begin;
select plan(18);

-- Prove each targeted FK column is covered by the leading key of a valid,
-- ready, non-partial index. Merely checking that a named index exists is not
-- sufficient: an index on another column or a partial index cannot support
-- every lookup needed by the FK constraint.
select ok(
  exists (
    select 1
    from pg_attribute a
    join pg_constraint fk
      on fk.conrelid = a.attrelid
     and fk.contype = 'f'
     and cardinality(fk.conkey) = 1
     and fk.conkey[1] = a.attnum
    join pg_index i
      on i.indrelid = a.attrelid
     and i.indisvalid
     and i.indisready
     and i.indpred is null
     and i.indnkeyatts >= cardinality(fk.conkey)
     and i.indkey[0] = fk.conkey[1]
    where a.attrelid = expected.table_name::regclass
      and a.attname = expected.column_name
      and not a.attisdropped
  ),
  format('%s.%s is a foreign-key column with a valid, non-partial leading-key index',
    expected.table_name, expected.column_name)
)
from (values
  ('public.crypto_mining_profit_settlements', 'verified_by'),
  ('public.crypto_mining_profit_withdrawal_requests', 'conversion_quote_id'),
  ('public.crypto_mining_profit_withdrawal_requests', 'owner_user_id'),
  ('public.crypto_mining_profit_withdrawal_requests', 'referrer_user_id'),
  ('public.crypto_mining_profit_withdrawal_requests', 'reviewed_by'),
  ('public.marketplace_seller_products', 'reviewed_by'),
  ('public.marketplace_seller_settlements', 'order_id'),
  ('public.marketplace_seller_settlements', 'paid_by'),
  ('public.marketplace_sellers', 'reviewed_by'),
  ('public.member_memberships', 'plan_slug'),
  ('public.module_owner_commission_rules', 'updated_by'),
  ('public.orders', 'marketplace_product_id'),
  ('public.owner_mining_devices', 'created_by'),
  ('public.wallet_conversion_quotes', 'created_by'),
  ('public.wallet_withdrawal_requests', 'conversion_quote_id'),
  ('public.marketplace_order_payments', 'order_id'),
  ('public.direct_conversations', 'created_by'),
  ('public.direct_messages', 'sender_user_id')
) as expected(table_name, column_name);

select * from finish();
rollback;
