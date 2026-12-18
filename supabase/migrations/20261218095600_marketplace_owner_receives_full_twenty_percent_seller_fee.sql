create or replace function public.capture_marketplace_owner_commission()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_owner_user_id uuid;
  v_member_user_id uuid;
begin
  select s.owner_user_id
    into v_owner_user_id
  from public.owner_commission_settings s
  where s.singleton = true
    and s.active = true;

  if v_owner_user_id is null or new.platform_revenue <= 0 then
    return new;
  end if;

  select o.user_id
    into v_member_user_id
  from public.orders o
  where o.id = new.order_id;

  -- Marketplace platform_revenue is already the seller-facing 20% fee.
  -- The owner receives 100% of that fee; do not apply the global 20% rate again.
  insert into public.owner_commission_ledger (
    owner_user_id,
    module_key,
    source_table,
    source_id,
    member_user_id,
    gross_amount,
    eligible_net_amount,
    commission_rate_bps,
    commission_amount,
    currency,
    evidence
  )
  values (
    v_owner_user_id,
    'ai_market',
    'marketplace_platform_revenue',
    new.id,
    v_member_user_id,
    new.gross_received,
    new.platform_revenue,
    10000,
    new.platform_revenue,
    new.currency,
    jsonb_build_object(
      'payment_id', new.payment_id,
      'order_id', new.order_id,
      'confirmed_at', new.confirmed_at,
      'confirmed_by', new.confirmed_by,
      'seller_fee_bps', 2000,
      'owner_share_of_platform_fee_bps', 10000
    )
  )
  on conflict (owner_user_id, source_table, source_id) do nothing;

  return new;
end;
$function$;
