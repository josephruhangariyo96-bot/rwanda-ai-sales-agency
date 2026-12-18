-- Seller-specific order linkage and exactly-once seller settlement.
-- The existing marketplace_platform_revenue trigger continues to credit the
-- owner with the already-calculated 20% platform fee. This migration never
-- applies a second commission to that fee.

alter table public.orders
  add column if not exists marketplace_seller_id uuid
    references public.marketplace_sellers(id) on delete restrict,
  add column if not exists marketplace_product_id uuid
    references public.marketplace_seller_products(id) on delete restrict;

create index if not exists orders_marketplace_seller_id_idx
  on public.orders (marketplace_seller_id)
  where marketplace_seller_id is not null;

create unique index if not exists marketplace_seller_settlements_payment_id_uidx
  on public.marketplace_seller_settlements (payment_id);

-- Match the precision rules used by verified marketplace revenue:
-- RWF=0 decimals, USD=2 decimals, USDT=6 decimals.
alter table public.marketplace_seller_settlements
  drop constraint if exists marketplace_seller_settlement_math;

alter table public.marketplace_seller_settlements
  add constraint marketplace_seller_settlement_math
  check (
    (
      currency = 'RWF'
      and platform_fee_amount = round(gross_amount * platform_fee_bps::numeric / 10000, 0)
      and seller_amount = gross_amount - platform_fee_amount
    )
    or (
      currency = 'USD'
      and platform_fee_amount = round(gross_amount * platform_fee_bps::numeric / 10000, 2)
      and seller_amount = gross_amount - platform_fee_amount
    )
    or (
      currency = 'USDT'
      and platform_fee_amount = round(gross_amount * platform_fee_bps::numeric / 10000, 6)
      and seller_amount = gross_amount - platform_fee_amount
    )
  );

create or replace function public.create_marketplace_seller_product_order(
  p_product_id uuid,
  p_customer_name text,
  p_customer_email text,
  p_customer_phone text,
  p_quantity integer,
  p_payment_method text,
  p_customer_consent boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_product public.marketplace_seller_products%rowtype;
  v_seller public.marketplace_sellers%rowtype;
  v_name text := btrim(coalesce(p_customer_name, ''));
  v_email text := lower(btrim(coalesce(p_customer_email, '')));
  v_phone text := nullif(btrim(coalesce(p_customer_phone, '')), '');
  v_method text := lower(btrim(coalesce(p_payment_method, '')));
  v_currency text;
  v_total numeric(20,6);
  v_order_number text;
  v_order_id uuid;
  v_payment_reference text;
  v_crypto_enabled boolean := false;
  v_crypto_wallet text := '';
  v_crypto_asset text := '';
  v_crypto_network text := '';
begin
  if p_customer_consent is not true then
    raise exception 'Customer consent is required.' using errcode = '22023';
  end if;
  if length(v_name) < 2 or length(v_name) > 120 then
    raise exception 'Enter a valid customer name.' using errcode = '22023';
  end if;
  if length(v_email) > 254
     or v_email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$' then
    raise exception 'Enter a valid email address.' using errcode = '22023';
  end if;
  if v_phone is not null and length(v_phone) > 30 then
    raise exception 'Phone number is too long.' using errcode = '22023';
  end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 20 then
    raise exception 'Quantity must be between 1 and 20.' using errcode = '22023';
  end if;
  if v_method not in ('momo', 'crypto') then
    raise exception 'Choose MTN MoMo or USDT TRC20.' using errcode = '22023';
  end if;

  select * into v_product
  from public.marketplace_seller_products
  where id = p_product_id and status = 'active'
  for share;
  if not found then
    raise exception 'This product is not available.' using errcode = '22023';
  end if;

  select * into v_seller
  from public.marketplace_sellers
  where id = v_product.seller_id and status = 'approved'
  for share;
  if not found then
    raise exception 'This seller is not approved.' using errcode = '22023';
  end if;

  v_currency := case when v_method = 'momo' then 'RWF' else 'USDT' end;
  if v_product.currency <> v_currency then
    raise exception 'This product is not priced in the selected payment currency.' using errcode = '22023';
  end if;

  -- Validate the live USDT checkout destination before creating a crypto order.
  if v_method = 'crypto' then
    select coalesce(crypto_enabled, false),
           coalesce(crypto_wallet_address, ''),
           coalesce(crypto_asset, ''),
           coalesce(crypto_network, '')
      into v_crypto_enabled, v_crypto_wallet, v_crypto_asset, v_crypto_network
    from public.site_settings
    where id = 1;

    if not coalesce(v_crypto_enabled, false)
       or v_crypto_asset <> 'USDT'
       or v_crypto_network <> 'TRC20'
       or length(v_crypto_wallet) <> 34
       or v_crypto_wallet !~ '^T[1-9A-HJ-NP-Za-km-z]{33}
    raise exception 'Invalid product price.' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_email, 0));
  if (
    select count(*) from public.orders o
    where lower(o.customer_email) = v_email
      and o.created_at > now() - interval '1 hour'
  ) >= 3 then
    raise exception 'Too many order requests. Try again later.' using errcode = '22023';
  end if;

  v_order_number := 'RAS-SLR-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
  insert into public.orders (
    order_number, customer_name, customer_email, customer_phone,
    service, description, quantity, unit_price, total_amount,
    currency, status, user_id, customer_consent_at, preferred_payment_method,
    quote_status, quoted_at, quote_expires_at,
    marketplace_seller_id, marketplace_product_id
  ) values (
    v_order_number, v_name, v_email, v_phone,
    v_product.title,
    left(v_product.description, 2000),
    p_quantity, v_product.price, v_total,
    v_currency, 'pending', auth.uid(), now(), v_method,
    'accepted', now(), now() + interval '7 days',
    v_seller.id, v_product.id
  ) returning id into v_order_id;

  -- Create the pending payment request atomically with the order so the
  -- customer can immediately look it up and submit proof through the existing flow.
  v_payment_reference := 'RAS-MKT-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
  insert into public.marketplace_order_payments (
    order_id, reference, method, amount, currency, platform_fee_bps
  ) values (
    v_order_id, v_payment_reference, v_method, v_total, v_currency, 2000
  );

  return jsonb_build_object(
    'ok', true,
    'order_id', v_order_id,
    'order_number', v_order_number,
    'payment_reference', v_payment_reference,
    'amount', v_total,
    'currency', v_currency,
    'payment_method', v_method,
    'platform_fee_percent', 20,
    'seller_share_percent', 80,
    'next_step', 'submit_payment_proof'
  );
end;
$function$;

revoke all on function public.create_marketplace_seller_product_order(uuid,text,text,text,integer,text,boolean) from public;
grant execute on function public.create_marketplace_seller_product_order(uuid,text,text,text,integer,text,boolean) to anon, authenticated;

create or replace function public.create_marketplace_seller_settlement_after_platform_revenue()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order public.orders%rowtype;
  v_fee numeric(20,6);
  v_seller_amount numeric(20,6);
begin
  select * into v_order
  from public.orders
  where id = new.order_id;

  if not found or v_order.marketplace_seller_id is null then
    return new;
  end if;

  if new.platform_fee_bps <> 2000 or new.platform_revenue < 0
     or new.provider_settlement < 0
     or new.platform_revenue + new.provider_settlement <> new.gross_received then
    raise exception 'Marketplace seller settlement does not match the fixed 20/80 split.';
  end if;

  v_fee := new.platform_revenue;
  v_seller_amount := new.provider_settlement;

  insert into public.marketplace_seller_settlements (
    payment_id, order_id, seller_id, gross_amount,
    platform_fee_bps, platform_fee_amount, seller_amount, currency, status
  ) values (
    new.payment_id, new.order_id, v_order.marketplace_seller_id,
    new.gross_received, 2000, v_fee, v_seller_amount, new.currency, 'pending'
  )
  on conflict (payment_id) do nothing;

  return new;
end;
$function$;

drop trigger if exists marketplace_seller_settlement_after_platform_revenue
  on public.marketplace_platform_revenue;

create trigger marketplace_seller_settlement_after_platform_revenue
after insert on public.marketplace_platform_revenue
for each row execute function public.create_marketplace_seller_settlement_after_platform_revenue();

revoke all on function public.create_marketplace_seller_settlement_after_platform_revenue() from public;

-- Manual seller payout confirmation is admin-only and requires an actual
-- external transfer reference. This records evidence; it does not send money.
create unique index if not exists marketplace_seller_settlement_payout_reference_uidx
  on public.marketplace_seller_settlements (lower(payout_reference))
  where payout_reference is not null;

create or replace function public.admin_mark_marketplace_seller_settlement_paid(
  p_settlement_id uuid,
  p_payout_reference text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_settlement public.marketplace_seller_settlements%rowtype;
  v_reference text := btrim(coalesce(p_payout_reference, ''));
begin
  if not coalesce(public.has_role(auth.uid(), 'admin'::public.app_role), false) then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;
  if p_settlement_id is null or length(v_reference) < 5 or length(v_reference) > 160 then
    raise exception 'A valid settlement and payout reference are required.' using errcode = '22023';
  end if;

  select * into v_settlement
  from public.marketplace_seller_settlements
  where id = p_settlement_id
  for update;

  if not found then
    raise exception 'Seller settlement not found.' using errcode = 'P0002';
  end if;
  if v_settlement.status <> 'pending' then
    raise exception 'Only pending seller settlements can be marked paid.' using errcode = '22023';
  end if;

  update public.marketplace_seller_settlements
  set status = 'paid',
      payout_reference = v_reference,
      paid_by = auth.uid(),
      paid_at = now()
  where id = p_settlement_id
    and status = 'pending';

  if not found then
    raise exception 'Seller settlement was already updated.' using errcode = '40001';
  end if;

  return jsonb_build_object(
    'ok', true,
    'settlement_id', p_settlement_id,
    'status', 'paid',
    'payout_reference', v_reference,
    'paid_at', now()
  );
end;
$function$;

revoke all on function public.admin_mark_marketplace_seller_settlement_paid(uuid,text) from public;
grant execute on function public.admin_mark_marketplace_seller_settlement_paid(uuid,text) to authenticated;

comment on function public.admin_mark_marketplace_seller_settlement_paid(uuid,text)
is 'Admin-only confirmation of a seller payout already sent externally; requires unique payout evidence and does not initiate a transfer.';

comment on function public.create_marketplace_seller_product_order(uuid,text,text,text,integer,text,boolean)
is 'Creates a seller-linked marketplace order at the approved product price. Payment is not marked verified here.';

comment on function public.create_marketplace_seller_settlement_after_platform_revenue()
is 'Creates exactly one pending seller 80% settlement only after verified platform revenue exists; the existing owner commission trigger books the platform 20% once.';
 then
      raise exception 'USDT TRC20 checkout is not enabled or the receiving wallet is not configured.'
        using errcode = '22023';
    end if;
  end if;

  v_total := round(v_product.price * p_quantity, 6);
  if v_total <= 0 then
    raise exception 'Invalid product price.' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_email, 0));
  if (
    select count(*) from public.orders o
    where lower(o.customer_email) = v_email
      and o.created_at > now() - interval '1 hour'
  ) >= 3 then
    raise exception 'Too many order requests. Try again later.' using errcode = '22023';
  end if;

  v_order_number := 'RAS-SLR-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
  insert into public.orders (
    order_number, customer_name, customer_email, customer_phone,
    service, description, quantity, unit_price, total_amount,
    currency, status, user_id, customer_consent_at, preferred_payment_method,
    quote_status, quoted_at, quote_expires_at,
    marketplace_seller_id, marketplace_product_id
  ) values (
    v_order_number, v_name, v_email, v_phone,
    v_product.title,
    left(v_product.description, 2000),
    p_quantity, v_product.price, v_total,
    v_currency, 'pending', auth.uid(), now(), v_method,
    'accepted', now(), now() + interval '7 days',
    v_seller.id, v_product.id
  ) returning id into v_order_id;

  return jsonb_build_object(
    'ok', true,
    'order_id', v_order_id,
    'order_number', v_order_number,
    'amount', v_total,
    'currency', v_currency,
    'payment_method', v_method,
    'platform_fee_percent', 20,
    'seller_share_percent', 80,
    'next_step', 'payment_request'
  );
end;
$function$;

revoke all on function public.create_marketplace_seller_product_order(uuid,text,text,text,integer,text,boolean) from public;
grant execute on function public.create_marketplace_seller_product_order(uuid,text,text,text,integer,text,boolean) to anon, authenticated;

create or replace function public.create_marketplace_seller_settlement_after_platform_revenue()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order public.orders%rowtype;
  v_fee numeric(20,6);
  v_seller_amount numeric(20,6);
begin
  select * into v_order
  from public.orders
  where id = new.order_id;

  if not found or v_order.marketplace_seller_id is null then
    return new;
  end if;

  if new.platform_fee_bps <> 2000 or new.platform_revenue < 0
     or new.provider_settlement < 0
     or new.platform_revenue + new.provider_settlement <> new.gross_received then
    raise exception 'Marketplace seller settlement does not match the fixed 20/80 split.';
  end if;

  v_fee := new.platform_revenue;
  v_seller_amount := new.provider_settlement;

  insert into public.marketplace_seller_settlements (
    payment_id, order_id, seller_id, gross_amount,
    platform_fee_bps, platform_fee_amount, seller_amount, currency, status
  ) values (
    new.payment_id, new.order_id, v_order.marketplace_seller_id,
    new.gross_received, 2000, v_fee, v_seller_amount, new.currency, 'pending'
  )
  on conflict (payment_id) do nothing;

  return new;
end;
$function$;

drop trigger if exists marketplace_seller_settlement_after_platform_revenue
  on public.marketplace_platform_revenue;

create trigger marketplace_seller_settlement_after_platform_revenue
after insert on public.marketplace_platform_revenue
for each row execute function public.create_marketplace_seller_settlement_after_platform_revenue();

revoke all on function public.create_marketplace_seller_settlement_after_platform_revenue() from public;

-- Manual seller payout confirmation is admin-only and requires an actual
-- external transfer reference. This records evidence; it does not send money.
create unique index if not exists marketplace_seller_settlement_payout_reference_uidx
  on public.marketplace_seller_settlements (lower(payout_reference))
  where payout_reference is not null;

create or replace function public.admin_mark_marketplace_seller_settlement_paid(
  p_settlement_id uuid,
  p_payout_reference text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_settlement public.marketplace_seller_settlements%rowtype;
  v_reference text := btrim(coalesce(p_payout_reference, ''));
begin
  if not coalesce(public.has_role(auth.uid(), 'admin'::public.app_role), false) then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;
  if p_settlement_id is null or length(v_reference) < 5 or length(v_reference) > 160 then
    raise exception 'A valid settlement and payout reference are required.' using errcode = '22023';
  end if;

  select * into v_settlement
  from public.marketplace_seller_settlements
  where id = p_settlement_id
  for update;

  if not found then
    raise exception 'Seller settlement not found.' using errcode = 'P0002';
  end if;
  if v_settlement.status <> 'pending' then
    raise exception 'Only pending seller settlements can be marked paid.' using errcode = '22023';
  end if;

  update public.marketplace_seller_settlements
  set status = 'paid',
      payout_reference = v_reference,
      paid_by = auth.uid(),
      paid_at = now()
  where id = p_settlement_id
    and status = 'pending';

  if not found then
    raise exception 'Seller settlement was already updated.' using errcode = '40001';
  end if;

  return jsonb_build_object(
    'ok', true,
    'settlement_id', p_settlement_id,
    'status', 'paid',
    'payout_reference', v_reference,
    'paid_at', now()
  );
end;
$function$;

revoke all on function public.admin_mark_marketplace_seller_settlement_paid(uuid,text) from public;
grant execute on function public.admin_mark_marketplace_seller_settlement_paid(uuid,text) to authenticated;

comment on function public.admin_mark_marketplace_seller_settlement_paid(uuid,text)
is 'Admin-only confirmation of a seller payout already sent externally; requires unique payout evidence and does not initiate a transfer.';

comment on function public.create_marketplace_seller_product_order(uuid,text,text,text,integer,text,boolean)
is 'Creates a seller-linked marketplace order at the approved product price. Payment is not marked verified here.';

comment on function public.create_marketplace_seller_settlement_after_platform_revenue()
is 'Creates exactly one pending seller 80% settlement only after verified platform revenue exists; the existing owner commission trigger books the platform 20% once.';
 then
      raise exception 'USDT TRC20 checkout is not configured with a valid wallet.' using errcode = '22023';
    end if;
  end if;

  if v_total <= 0 then
    raise exception 'Invalid product price.' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_email, 0));
  if (
    select count(*) from public.orders o
    where lower(o.customer_email) = v_email
      and o.created_at > now() - interval '1 hour'
  ) >= 3 then
    raise exception 'Too many order requests. Try again later.' using errcode = '22023';
  end if;

  v_order_number := 'RAS-SLR-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
  insert into public.orders (
    order_number, customer_name, customer_email, customer_phone,
    service, description, quantity, unit_price, total_amount,
    currency, status, user_id, customer_consent_at, preferred_payment_method,
    quote_status, quoted_at, quote_expires_at,
    marketplace_seller_id, marketplace_product_id
  ) values (
    v_order_number, v_name, v_email, v_phone,
    v_product.title,
    left(v_product.description, 2000),
    p_quantity, v_product.price, v_total,
    v_currency, 'pending', auth.uid(), now(), v_method,
    'accepted', now(), now() + interval '7 days',
    v_seller.id, v_product.id
  ) returning id into v_order_id;

  -- Create the pending payment request atomically with the order so the
  -- customer can immediately look it up and submit proof through the existing flow.
  v_payment_reference := 'RAS-MKT-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
  insert into public.marketplace_order_payments (
    order_id, reference, method, amount, currency, platform_fee_bps
  ) values (
    v_order_id, v_payment_reference, v_method, v_total, v_currency, 2000
  );

  return jsonb_build_object(
    'ok', true,
    'order_id', v_order_id,
    'order_number', v_order_number,
    'payment_reference', v_payment_reference,
    'amount', v_total,
    'currency', v_currency,
    'payment_method', v_method,
    'platform_fee_percent', 20,
    'seller_share_percent', 80,
    'next_step', 'submit_payment_proof'
  );
end;
$function$;

revoke all on function public.create_marketplace_seller_product_order(uuid,text,text,text,integer,text,boolean) from public;
grant execute on function public.create_marketplace_seller_product_order(uuid,text,text,text,integer,text,boolean) to anon, authenticated;

create or replace function public.create_marketplace_seller_settlement_after_platform_revenue()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order public.orders%rowtype;
  v_fee numeric(20,6);
  v_seller_amount numeric(20,6);
begin
  select * into v_order
  from public.orders
  where id = new.order_id;

  if not found or v_order.marketplace_seller_id is null then
    return new;
  end if;

  if new.platform_fee_bps <> 2000 or new.platform_revenue < 0
     or new.provider_settlement < 0
     or new.platform_revenue + new.provider_settlement <> new.gross_received then
    raise exception 'Marketplace seller settlement does not match the fixed 20/80 split.';
  end if;

  v_fee := new.platform_revenue;
  v_seller_amount := new.provider_settlement;

  insert into public.marketplace_seller_settlements (
    payment_id, order_id, seller_id, gross_amount,
    platform_fee_bps, platform_fee_amount, seller_amount, currency, status
  ) values (
    new.payment_id, new.order_id, v_order.marketplace_seller_id,
    new.gross_received, 2000, v_fee, v_seller_amount, new.currency, 'pending'
  )
  on conflict (payment_id) do nothing;

  return new;
end;
$function$;

drop trigger if exists marketplace_seller_settlement_after_platform_revenue
  on public.marketplace_platform_revenue;

create trigger marketplace_seller_settlement_after_platform_revenue
after insert on public.marketplace_platform_revenue
for each row execute function public.create_marketplace_seller_settlement_after_platform_revenue();

revoke all on function public.create_marketplace_seller_settlement_after_platform_revenue() from public;

-- Manual seller payout confirmation is admin-only and requires an actual
-- external transfer reference. This records evidence; it does not send money.
create unique index if not exists marketplace_seller_settlement_payout_reference_uidx
  on public.marketplace_seller_settlements (lower(payout_reference))
  where payout_reference is not null;

create or replace function public.admin_mark_marketplace_seller_settlement_paid(
  p_settlement_id uuid,
  p_payout_reference text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_settlement public.marketplace_seller_settlements%rowtype;
  v_reference text := btrim(coalesce(p_payout_reference, ''));
begin
  if not coalesce(public.has_role(auth.uid(), 'admin'::public.app_role), false) then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;
  if p_settlement_id is null or length(v_reference) < 5 or length(v_reference) > 160 then
    raise exception 'A valid settlement and payout reference are required.' using errcode = '22023';
  end if;

  select * into v_settlement
  from public.marketplace_seller_settlements
  where id = p_settlement_id
  for update;

  if not found then
    raise exception 'Seller settlement not found.' using errcode = 'P0002';
  end if;
  if v_settlement.status <> 'pending' then
    raise exception 'Only pending seller settlements can be marked paid.' using errcode = '22023';
  end if;

  update public.marketplace_seller_settlements
  set status = 'paid',
      payout_reference = v_reference,
      paid_by = auth.uid(),
      paid_at = now()
  where id = p_settlement_id
    and status = 'pending';

  if not found then
    raise exception 'Seller settlement was already updated.' using errcode = '40001';
  end if;

  return jsonb_build_object(
    'ok', true,
    'settlement_id', p_settlement_id,
    'status', 'paid',
    'payout_reference', v_reference,
    'paid_at', now()
  );
end;
$function$;

revoke all on function public.admin_mark_marketplace_seller_settlement_paid(uuid,text) from public;
grant execute on function public.admin_mark_marketplace_seller_settlement_paid(uuid,text) to authenticated;

comment on function public.admin_mark_marketplace_seller_settlement_paid(uuid,text)
is 'Admin-only confirmation of a seller payout already sent externally; requires unique payout evidence and does not initiate a transfer.';

comment on function public.create_marketplace_seller_product_order(uuid,text,text,text,integer,text,boolean)
is 'Creates a seller-linked marketplace order at the approved product price. Payment is not marked verified here.';

comment on function public.create_marketplace_seller_settlement_after_platform_revenue()
is 'Creates exactly one pending seller 80% settlement only after verified platform revenue exists; the existing owner commission trigger books the platform 20% once.';
 then
      raise exception 'USDT TRC20 checkout is not enabled or the receiving wallet is not configured.'
        using errcode = '22023';
    end if;
  end if;

  v_total := round(v_product.price * p_quantity, 6);
  if v_total <= 0 then
    raise exception 'Invalid product price.' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_email, 0));
  if (
    select count(*) from public.orders o
    where lower(o.customer_email) = v_email
      and o.created_at > now() - interval '1 hour'
  ) >= 3 then
    raise exception 'Too many order requests. Try again later.' using errcode = '22023';
  end if;

  v_order_number := 'RAS-SLR-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
  insert into public.orders (
    order_number, customer_name, customer_email, customer_phone,
    service, description, quantity, unit_price, total_amount,
    currency, status, user_id, customer_consent_at, preferred_payment_method,
    quote_status, quoted_at, quote_expires_at,
    marketplace_seller_id, marketplace_product_id
  ) values (
    v_order_number, v_name, v_email, v_phone,
    v_product.title,
    left(v_product.description, 2000),
    p_quantity, v_product.price, v_total,
    v_currency, 'pending', auth.uid(), now(), v_method,
    'accepted', now(), now() + interval '7 days',
    v_seller.id, v_product.id
  ) returning id into v_order_id;

  return jsonb_build_object(
    'ok', true,
    'order_id', v_order_id,
    'order_number', v_order_number,
    'amount', v_total,
    'currency', v_currency,
    'payment_method', v_method,
    'platform_fee_percent', 20,
    'seller_share_percent', 80,
    'next_step', 'payment_request'
  );
end;
$function$;

revoke all on function public.create_marketplace_seller_product_order(uuid,text,text,text,integer,text,boolean) from public;
grant execute on function public.create_marketplace_seller_product_order(uuid,text,text,text,integer,text,boolean) to anon, authenticated;

create or replace function public.create_marketplace_seller_settlement_after_platform_revenue()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order public.orders%rowtype;
  v_fee numeric(20,6);
  v_seller_amount numeric(20,6);
begin
  select * into v_order
  from public.orders
  where id = new.order_id;

  if not found or v_order.marketplace_seller_id is null then
    return new;
  end if;

  if new.platform_fee_bps <> 2000 or new.platform_revenue < 0
     or new.provider_settlement < 0
     or new.platform_revenue + new.provider_settlement <> new.gross_received then
    raise exception 'Marketplace seller settlement does not match the fixed 20/80 split.';
  end if;

  v_fee := new.platform_revenue;
  v_seller_amount := new.provider_settlement;

  insert into public.marketplace_seller_settlements (
    payment_id, order_id, seller_id, gross_amount,
    platform_fee_bps, platform_fee_amount, seller_amount, currency, status
  ) values (
    new.payment_id, new.order_id, v_order.marketplace_seller_id,
    new.gross_received, 2000, v_fee, v_seller_amount, new.currency, 'pending'
  )
  on conflict (payment_id) do nothing;

  return new;
end;
$function$;

drop trigger if exists marketplace_seller_settlement_after_platform_revenue
  on public.marketplace_platform_revenue;

create trigger marketplace_seller_settlement_after_platform_revenue
after insert on public.marketplace_platform_revenue
for each row execute function public.create_marketplace_seller_settlement_after_platform_revenue();

revoke all on function public.create_marketplace_seller_settlement_after_platform_revenue() from public;

-- Manual seller payout confirmation is admin-only and requires an actual
-- external transfer reference. This records evidence; it does not send money.
create unique index if not exists marketplace_seller_settlement_payout_reference_uidx
  on public.marketplace_seller_settlements (lower(payout_reference))
  where payout_reference is not null;

create or replace function public.admin_mark_marketplace_seller_settlement_paid(
  p_settlement_id uuid,
  p_payout_reference text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_settlement public.marketplace_seller_settlements%rowtype;
  v_reference text := btrim(coalesce(p_payout_reference, ''));
begin
  if not coalesce(public.has_role(auth.uid(), 'admin'::public.app_role), false) then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;
  if p_settlement_id is null or length(v_reference) < 5 or length(v_reference) > 160 then
    raise exception 'A valid settlement and payout reference are required.' using errcode = '22023';
  end if;

  select * into v_settlement
  from public.marketplace_seller_settlements
  where id = p_settlement_id
  for update;

  if not found then
    raise exception 'Seller settlement not found.' using errcode = 'P0002';
  end if;
  if v_settlement.status <> 'pending' then
    raise exception 'Only pending seller settlements can be marked paid.' using errcode = '22023';
  end if;

  update public.marketplace_seller_settlements
  set status = 'paid',
      payout_reference = v_reference,
      paid_by = auth.uid(),
      paid_at = now()
  where id = p_settlement_id
    and status = 'pending';

  if not found then
    raise exception 'Seller settlement was already updated.' using errcode = '40001';
  end if;

  return jsonb_build_object(
    'ok', true,
    'settlement_id', p_settlement_id,
    'status', 'paid',
    'payout_reference', v_reference,
    'paid_at', now()
  );
end;
$function$;

revoke all on function public.admin_mark_marketplace_seller_settlement_paid(uuid,text) from public;
grant execute on function public.admin_mark_marketplace_seller_settlement_paid(uuid,text) to authenticated;

comment on function public.admin_mark_marketplace_seller_settlement_paid(uuid,text)
is 'Admin-only confirmation of a seller payout already sent externally; requires unique payout evidence and does not initiate a transfer.';

comment on function public.create_marketplace_seller_product_order(uuid,text,text,text,integer,text,boolean)
is 'Creates a seller-linked marketplace order at the approved product price. Payment is not marked verified here.';

comment on function public.create_marketplace_seller_settlement_after_platform_revenue()
is 'Creates exactly one pending seller 80% settlement only after verified platform revenue exists; the existing owner commission trigger books the platform 20% once.';
