-- Fix idempotent marketplace seller settlement insertion.
-- The settlement ledger is unique on (payment_id, seller_id), not payment_id
-- alone. The old conflict target could not be inferred and caused verified
-- marketplace revenue inserts to fail when the seller settlement trigger ran.

create or replace function public.create_marketplace_seller_settlement_after_platform_revenue()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order public.orders%rowtype;
begin
  select *
    into v_order
  from public.orders
  where id = new.order_id;

  if not found or v_order.marketplace_seller_id is null then
    return new;
  end if;

  if new.platform_fee_bps <> 2000
    or new.platform_revenue < 0
    or new.provider_settlement < 0
    or new.platform_revenue + new.provider_settlement <> new.gross_received then
    raise exception 'Marketplace seller settlement does not match the fixed 20/80 split.';
  end if;

  insert into public.marketplace_seller_settlements (
    payment_id,
    order_id,
    seller_id,
    gross_amount,
    platform_fee_bps,
    platform_fee_amount,
    seller_amount,
    currency,
    status
  )
  values (
    new.payment_id,
    new.order_id,
    v_order.marketplace_seller_id,
    new.gross_received,
    2000,
    new.platform_revenue,
    new.provider_settlement,
    new.currency,
    'pending'
  )
  on conflict (payment_id, seller_id) do nothing;

  return new;
end;
$function$;
