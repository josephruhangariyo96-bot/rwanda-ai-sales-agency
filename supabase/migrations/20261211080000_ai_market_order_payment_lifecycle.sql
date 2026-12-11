-- AI Market order payment lifecycle: quote -> proof -> manual verification -> platform revenue.
-- Customer-facing RPCs never accept a price or mark a payment verified.

create table if not exists public.marketplace_order_payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  reference text not null unique,
  method text not null check (method in ('momo','crypto')),
  amount numeric(14,2) not null check (amount > 0),
  currency text not null check (currency in ('USD','RWF')),
  platform_fee_bps integer not null check (platform_fee_bps between 0 and 5000),
  status text not null default 'pending' check (status in ('pending','submitted','verified','rejected')),
  payer_number text,
  transaction_reference text,
  admin_notes text,
  created_at timestamptz not null default now(),
  submitted_at timestamptz,
  verified_at timestamptz,
  verified_by uuid references auth.users(id)
);

create unique index if not exists marketplace_order_payments_one_open_per_order
  on public.marketplace_order_payments(order_id) where status in ('pending','submitted');
create unique index if not exists marketplace_order_payments_unique_transaction
  on public.marketplace_order_payments(lower(transaction_reference))
  where transaction_reference is not null;

create table if not exists public.marketplace_platform_revenue (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null unique references public.marketplace_order_payments(id) on delete restrict,
  order_id uuid not null references public.orders(id) on delete restrict,
  gross_received numeric(14,2) not null,
  platform_fee_bps integer not null,
  platform_revenue numeric(14,2) not null,
  provider_settlement numeric(14,2) not null,
  currency text not null check (currency in ('USD','RWF')),
  confirmed_at timestamptz not null default now(),
  confirmed_by uuid references auth.users(id)
);

create table if not exists public.marketplace_payment_access_attempts (
  id bigint generated always as identity primary key,
  email_hash text not null,
  attempted_at timestamptz not null default now()
);
create index if not exists marketplace_payment_access_attempts_email_time
  on public.marketplace_payment_access_attempts(email_hash, attempted_at desc);

alter table public.marketplace_order_payments enable row level security;
alter table public.marketplace_platform_revenue enable row level security;
alter table public.marketplace_payment_access_attempts enable row level security;

drop policy if exists "Admins manage marketplace order payments" on public.marketplace_order_payments;
create policy "Admins manage marketplace order payments" on public.marketplace_order_payments
  for all to authenticated using (public.has_role(auth.uid(), 'admin'::public.app_role))
  with check (public.has_role(auth.uid(), 'admin'::public.app_role));

drop policy if exists "Admins read marketplace platform revenue" on public.marketplace_platform_revenue;
create policy "Admins read marketplace platform revenue" on public.marketplace_platform_revenue
  for select to authenticated using (public.has_role(auth.uid(), 'admin'::public.app_role));

-- No direct table access for visitors or ordinary authenticated users.
revoke all on public.marketplace_order_payments from anon, authenticated;
revoke all on public.marketplace_platform_revenue from anon, authenticated;
revoke all on public.marketplace_payment_access_attempts from anon, authenticated;
grant select on public.marketplace_order_payments, public.marketplace_platform_revenue to authenticated;

create or replace function public.admin_create_marketplace_payment_request(
  p_order_id uuid, p_method text, p_platform_fee_bps integer
) returns jsonb
language plpgsql security definer set search_path = pg_catalog
as $$
declare v_order public.orders%rowtype; v_ref text; v_payment public.marketplace_order_payments%rowtype;
begin
  if not public.has_role(auth.uid(), 'admin'::public.app_role) then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;
  if p_method not in ('momo','crypto') or p_platform_fee_bps is null or p_platform_fee_bps < 0 or p_platform_fee_bps > 5000 then
    raise exception 'Invalid payment method or platform fee.';
  end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if not found or v_order.total_amount <= 0 or v_order.status <> 'pending' then
    raise exception 'Only pending orders with a positive total can receive a payment request.';
  end if;
  if exists(select 1 from public.marketplace_order_payments where order_id=p_order_id and status in ('pending','submitted')) then
    raise exception 'An open payment request already exists for this order.';
  end if;
  v_ref := 'RAS-MKT-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12));
  insert into public.marketplace_order_payments(order_id,reference,method,amount,currency,platform_fee_bps)
  values(p_order_id,v_ref,p_method,v_order.total_amount,v_order.currency,p_platform_fee_bps)
  returning * into v_payment;
  return jsonb_build_object('ok',true,'reference',v_payment.reference,'amount',v_payment.amount,'currency',v_payment.currency);
end;
$$;

create or replace function public.lookup_marketplace_order_payment(p_reference text,p_email text)
returns jsonb language plpgsql security definer set search_path = pg_catalog
as $$
declare v_email text := lower(btrim(coalesce(p_email,''))); v_payment public.marketplace_order_payments%rowtype; v_order public.orders%rowtype; v_settings public.site_settings%rowtype; v_hash text;
begin
  if length(v_email)>254 or v_email !~* '^[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}$' then return jsonb_build_object('ok',false,'error','not_found'); end if;
  v_hash := encode(extensions.digest(v_email,'sha256'),'hex');
  perform pg_advisory_xact_lock(hashtextextended(v_hash,0));
  delete from public.marketplace_payment_access_attempts where attempted_at < now()-interval '2 days';
  if (select count(*) from public.marketplace_payment_access_attempts where email_hash=v_hash and attempted_at>now()-interval '1 hour') >= 10 then
    return jsonb_build_object('ok',false,'error','rate_limited');
  end if;
  insert into public.marketplace_payment_access_attempts(email_hash) values(v_hash);
  select p.* into v_payment from public.marketplace_order_payments p
    join public.orders o on o.id=p.order_id
    where p.reference=upper(btrim(coalesce(p_reference,''))) and lower(o.customer_email)=v_email;
  if not found then return jsonb_build_object('ok',false,'error','not_found'); end if;
  select * into v_order from public.orders where id=v_payment.order_id;
  select * into v_settings from public.site_settings where id=1;
  return jsonb_build_object(
    'ok',true,'reference',v_payment.reference,'service',v_order.service,
    'amount',v_payment.amount,'currency',v_payment.currency,'method',v_payment.method,'status',v_payment.status,
    'momo_number',v_settings.momo_number,'momo_account_name',v_settings.momo_account_name,
    'crypto_enabled',v_settings.crypto_enabled,'crypto_wallet_address',case when v_settings.crypto_enabled then v_settings.crypto_wallet_address else null end,
    'crypto_asset',v_settings.crypto_asset,'crypto_network',v_settings.crypto_network
  );
end;
$$;

create or replace function public.submit_marketplace_order_payment_proof(
  p_reference text,p_email text,p_payer_number text,p_transaction_reference text
) returns jsonb language plpgsql security definer set search_path = pg_catalog
as $$
declare v_email text := lower(btrim(coalesce(p_email,''))); v_payment public.marketplace_order_payments%rowtype; v_hash text; v_tx text := btrim(coalesce(p_transaction_reference,'')); v_payer text := regexp_replace(btrim(coalesce(p_payer_number,'')), '[[:space:]()-]', '', 'g');
begin
  if length(v_email)>254 or v_email !~* '^[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}$' or length(v_tx)<8 or length(v_tx)>180 then
    return jsonb_build_object('ok',false,'error','invalid_input');
  end if;
  v_hash := encode(extensions.digest(v_email,'sha256'),'hex');
  perform pg_advisory_xact_lock(hashtextextended(v_hash,0));
  if (select count(*) from public.marketplace_payment_access_attempts where email_hash=v_hash and attempted_at>now()-interval '1 hour') >= 10 then
    return jsonb_build_object('ok',false,'error','rate_limited');
  end if;
  insert into public.marketplace_payment_access_attempts(email_hash) values(v_hash);
  select p.* into v_payment from public.marketplace_order_payments p
    join public.orders o on o.id=p.order_id
    where p.reference=upper(btrim(coalesce(p_reference,''))) and lower(o.customer_email)=v_email
    for update of p;
  if not found then return jsonb_build_object('ok',false,'error','not_found'); end if;
  if v_payment.status <> 'pending' then return jsonb_build_object('ok',false,'error','invalid_state'); end if;
  if v_payment.method = 'momo' and v_payer !~ '^[+]?[0-9]{8,15}$' then
    return jsonb_build_object('ok',false,'error','invalid_payer_number');
  end if;
  if v_payment.method = 'crypto' then v_payer := null; end if;
  if exists(select 1 from public.marketplace_order_payments where lower(transaction_reference)=lower(v_tx)) then
    return jsonb_build_object('ok',false,'error','duplicate_reference');
  end if;
  update public.marketplace_order_payments set status='submitted',
    payer_number=nullif(v_payer,''),
    transaction_reference=v_tx, submitted_at=now()
    where id=v_payment.id;
  return jsonb_build_object('ok',true,'status','submitted');
end;
$$;

create or replace function public.admin_update_marketplace_order_payment(
  p_payment_id uuid,p_status text,p_admin_notes text default null
) returns jsonb language plpgsql security definer set search_path = pg_catalog
as $$
declare v_payment public.marketplace_order_payments%rowtype; v_platform numeric(14,2); v_settlement numeric(14,2);
begin
  if not public.has_role(auth.uid(), 'admin'::public.app_role) then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;
  if p_status not in ('verified','rejected') then raise exception 'Invalid payment status.'; end if;
  select * into v_payment from public.marketplace_order_payments where id=p_payment_id for update;
  if not found or v_payment.status <> 'submitted' then raise exception 'Only submitted payments can be reviewed.'; end if;
  if p_status='verified' then
    if v_payment.transaction_reference is null then raise exception 'Transaction reference is required.'; end if;
    v_platform := round(v_payment.amount * v_payment.platform_fee_bps / 10000.0,2);
    v_settlement := v_payment.amount - v_platform;
    update public.marketplace_order_payments set status='verified',verified_at=now(),verified_by=auth.uid(),admin_notes=nullif(left(coalesce(p_admin_notes,''),2000),'') where id=p_payment_id;
    insert into public.marketplace_platform_revenue(payment_id,order_id,gross_received,platform_fee_bps,platform_revenue,provider_settlement,currency,confirmed_by)
    values(v_payment.id,v_payment.order_id,v_payment.amount,v_payment.platform_fee_bps,v_platform,v_settlement,v_payment.currency,auth.uid());
    update public.orders set status='confirmed',updated_at=now() where id=v_payment.order_id and status in ('pending','confirmed');
  else
    update public.marketplace_order_payments set status='rejected',admin_notes=nullif(left(coalesce(p_admin_notes,''),2000),'') where id=p_payment_id;
  end if;
  return jsonb_build_object('ok',true,'status',p_status);
end;
$$;

revoke all on function public.admin_create_marketplace_payment_request(uuid,text,integer) from public, anon;
revoke all on function public.lookup_marketplace_order_payment(text,text) from public;
revoke all on function public.submit_marketplace_order_payment_proof(text,text,text,text) from public;
revoke all on function public.admin_update_marketplace_order_payment(uuid,text,text) from public, anon;
grant execute on function public.admin_create_marketplace_payment_request(uuid,text,integer) to authenticated;
grant execute on function public.lookup_marketplace_order_payment(text,text) to anon, authenticated;
grant execute on function public.submit_marketplace_order_payment_proof(text,text,text,text) to anon, authenticated;
grant execute on function public.admin_update_marketplace_order_payment(uuid,text,text) to authenticated;
 then
    return jsonb_build_object('ok',false,'error','invalid_payer_number');
  end if;
  if v_payment.method = 'crypto' then v_payer := null; end if;
  if exists(select 1 from public.marketplace_order_payments where lower(transaction_reference)=lower(v_tx)) then
    return jsonb_build_object('ok',false,'error','duplicate_reference');
  end if;
  update public.marketplace_order_payments set status='submitted',
    payer_number=nullif(btrim(coalesce(p_payer_number,'')),''),
    transaction_reference=v_tx, submitted_at=now()
    where id=v_payment.id;
  return jsonb_build_object('ok',true,'status','submitted');
end;
$$;

create or replace function public.admin_update_marketplace_order_payment(
  p_payment_id uuid,p_status text,p_admin_notes text default null
) returns jsonb language plpgsql security definer set search_path = pg_catalog
as $$
declare v_payment public.marketplace_order_payments%rowtype; v_platform numeric(14,2); v_settlement numeric(14,2);
begin
  if not public.has_role(auth.uid(), 'admin'::public.app_role) then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;
  if p_status not in ('verified','rejected') then raise exception 'Invalid payment status.'; end if;
  select * into v_payment from public.marketplace_order_payments where id=p_payment_id for update;
  if not found or v_payment.status <> 'submitted' then raise exception 'Only submitted payments can be reviewed.'; end if;
  if p_status='verified' then
    if v_payment.transaction_reference is null then raise exception 'Transaction reference is required.'; end if;
    v_platform := round(v_payment.amount * v_payment.platform_fee_bps / 10000.0,2);
    v_settlement := v_payment.amount - v_platform;
    update public.marketplace_order_payments set status='verified',verified_at=now(),verified_by=auth.uid(),admin_notes=nullif(left(coalesce(p_admin_notes,''),2000),'') where id=p_payment_id;
    insert into public.marketplace_platform_revenue(payment_id,order_id,gross_received,platform_fee_bps,platform_revenue,provider_settlement,currency,confirmed_by)
    values(v_payment.id,v_payment.order_id,v_payment.amount,v_payment.platform_fee_bps,v_platform,v_settlement,v_payment.currency,auth.uid());
    update public.orders set status='confirmed',updated_at=now() where id=v_payment.order_id and status in ('pending','confirmed');
  else
    update public.marketplace_order_payments set status='rejected',admin_notes=nullif(left(coalesce(p_admin_notes,''),2000),'') where id=p_payment_id;
  end if;
  return jsonb_build_object('ok',true,'status',p_status);
end;
$$;

revoke all on function public.admin_create_marketplace_payment_request(uuid,text,integer) from public, anon;
revoke all on function public.lookup_marketplace_order_payment(text,text) from public;
revoke all on function public.submit_marketplace_order_payment_proof(text,text,text,text) from public;
revoke all on function public.admin_update_marketplace_order_payment(uuid,text,text) from public, anon;
grant execute on function public.admin_create_marketplace_payment_request(uuid,text,integer) to authenticated;
grant execute on function public.lookup_marketplace_order_payment(text,text) to anon, authenticated;
grant execute on function public.submit_marketplace_order_payment_proof(text,text,text,text) to anon, authenticated;
grant execute on function public.admin_update_marketplace_order_payment(uuid,text,text) to authenticated;
