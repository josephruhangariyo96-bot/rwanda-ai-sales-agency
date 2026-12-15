-- AI Market public quote RPC abuse controls.
-- Review-only migration: test on an isolated database before production rollout.

create table if not exists public.marketplace_quote_access_attempts (
  attempt_key text not null,
  created_at timestamptz not null default now()
);

create index if not exists marketplace_quote_access_attempts_key_time_idx
  on public.marketplace_quote_access_attempts (attempt_key, created_at);

create index if not exists marketplace_quote_access_attempts_created_at_idx
  on public.marketplace_quote_access_attempts (created_at);

alter table public.marketplace_quote_access_attempts enable row level security;
revoke all on public.marketplace_quote_access_attempts from public, anon, authenticated;

create or replace function public.allow_marketplace_quote_access_attempt(
  p_order_number text,
  p_customer_email text,
  p_action text,
  p_ip_hash text
) returns boolean
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_key text;
  v_email_key text;
  v_count integer;
  v_email_count integer;
  v_ip_key text;
  v_ip_count integer;
begin
  if p_ip_hash is null or p_ip_hash !~ '^[0-9a-f]{64} md5(
    'email:' || lower(btrim(coalesce(p_customer_email, ''))) || ':' || coalesce(p_action, '')
  );
  v_key := md5(
    'pair:' || lower(btrim(coalesce(p_customer_email, ''))) || ':' ||
    upper(btrim(coalesce(p_order_number, ''))) || ':' || coalesce(p_action, '')
  );

  -- Acquire locks in a consistent email, IP, pair order to avoid deadlocks.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('marketplace_quote:' || v_email_key, 0)
  );
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('marketplace_quote:' || v_ip_key, 0)
  );
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('marketplace_quote:' || v_key, 0)
  );

  -- Remove a bounded batch globally; per-key-only cleanup would let unique
  -- order/email pairs leave stale rows behind indefinitely.
  delete from public.marketplace_quote_access_attempts
  where ctid in (
    select ctid
    from public.marketplace_quote_access_attempts
    where created_at < now() - interval '24 hours'
    order by created_at
    limit 250
  );

  select count(*) into v_email_count
  from public.marketplace_quote_access_attempts
  where attempt_key = v_email_key
    and created_at > now() - interval '10 minutes';

  select count(*) into v_ip_count
  from public.marketplace_quote_access_attempts
  where attempt_key = v_ip_key
    and created_at > now() - interval '10 minutes';

  select count(*) into v_count
  from public.marketplace_quote_access_attempts
  where attempt_key = v_key
    and created_at > now() - interval '10 minutes';

  -- Enforce both a per-email/action cap across order-number variations and
  -- the narrower per-email/order/action cap.
  if v_email_count >= 8 or v_count >= 8 or v_ip_count >= 30 then
    return false;
  end if;

  insert into public.marketplace_quote_access_attempts(attempt_key)
  values (v_email_key), (v_ip_key), (v_key);
  return true;
end;
$function$;

revoke all on function public.allow_marketplace_quote_access_attempt(text,text,text)
  from public, anon, authenticated;

create or replace function public.lookup_marketplace_order_quote(
  p_order_number text,
  p_customer_email text,
  p_ip_hash text
)
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog'
as $function$
declare
  v_order public.orders%rowtype;
begin
  if p_order_number is null or length(btrim(p_order_number)) < 4
     or length(p_order_number) > 40
     or p_customer_email is null or length(p_customer_email) > 254
     or p_customer_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  if not public.allow_marketplace_quote_access_attempt(
    p_order_number, p_customer_email, 'lookup', p_ip_hash
  ) then
    -- Keep the public response indistinguishable from an unknown order.
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  select * into v_order
  from public.orders
  where order_number = upper(btrim(p_order_number))
    and lower(customer_email) = lower(btrim(p_customer_email));

  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  if v_order.quote_status = 'sent'
     and v_order.quote_expires_at is not null
     and v_order.quote_expires_at <= now() then
    update public.orders
    set quote_status = 'expired'
    where id = v_order.id and quote_status = 'sent';
    v_order.quote_status := 'expired';
  end if;

  return jsonb_build_object(
    'ok', true,
    'order_number', v_order.order_number,
    'service', v_order.service,
    'quantity', v_order.quantity,
    'unit_price', case when v_order.quote_status in ('sent', 'accepted') then v_order.unit_price else null end,
    'total_amount', case when v_order.quote_status in ('sent', 'accepted') then v_order.total_amount else null end,
    'currency', v_order.currency,
    'quote_status', v_order.quote_status,
    'quoted_at', v_order.quoted_at,
    'quote_expires_at', v_order.quote_expires_at,
    'quote_note', case when v_order.quote_status in ('sent', 'accepted') then v_order.quote_note else null end
  );
end;
$function$;

create or replace function public.respond_to_marketplace_order_quote(
  p_order_number text,
  p_customer_email text,
  p_decision text,
  p_ip_hash text
)
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog'
as $function$
declare
  v_order public.orders%rowtype;
  v_next_status text;
begin
  if p_order_number is null or length(btrim(p_order_number)) < 4
     or length(p_order_number) > 40
     or p_customer_email is null or length(p_customer_email) > 254
     or p_customer_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
     or lower(btrim(coalesce(p_decision, ''))) not in ('accepted', 'rejected') then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  if not public.allow_marketplace_quote_access_attempt(
    p_order_number, p_customer_email, 'respond', p_ip_hash
  ) then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  select * into v_order
  from public.orders
  where order_number = upper(btrim(p_order_number))
    and lower(customer_email) = lower(btrim(p_customer_email))
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  if v_order.quote_status <> 'sent' then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  if v_order.quote_expires_at is null or v_order.quote_expires_at <= now() then
    update public.orders set quote_status = 'expired' where id = v_order.id;
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  v_next_status := lower(btrim(p_decision));
  update public.orders
  set quote_status = v_next_status
  where id = v_order.id;

  return jsonb_build_object('ok', true, 'quote_status', v_next_status);
end;
$function$;

revoke all on function public.lookup_marketplace_order_quote(text,text,text) from public, anon, authenticated;
grant execute on function public.lookup_marketplace_order_quote(text,text,text) to service_role;
revoke all on function public.respond_to_marketplace_order_quote(text,text,text,text) from public, anon, authenticated;
grant execute on function public.respond_to_marketplace_order_quote(text,text,text,text) to service_role;
 then
    raise exception 'Trusted request identity is required.' using errcode = '22023';
  end if;
  v_ip_key := md5('ip:' || p_ip_hash || ':' || coalesce(p_action, ''));
  v_email_key := md5(
    'email:' || lower(btrim(coalesce(p_customer_email, ''))) || ':' || coalesce(p_action, '')
  );
  v_key := md5(
    'pair:' || lower(btrim(coalesce(p_customer_email, ''))) || ':' ||
    upper(btrim(coalesce(p_order_number, ''))) || ':' || coalesce(p_action, '')
  );

  -- Always acquire the email bucket first, then the pair bucket, to keep
  -- lock ordering consistent for concurrent requests.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('marketplace_quote:' || v_email_key, 0)
  );
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('marketplace_quote:' || v_key, 0)
  );

  -- Remove a bounded batch globally; per-key-only cleanup would let unique
  -- order/email pairs leave stale rows behind indefinitely.
  delete from public.marketplace_quote_access_attempts
  where ctid in (
    select ctid
    from public.marketplace_quote_access_attempts
    where created_at < now() - interval '24 hours'
    order by created_at
    limit 250
  );

  select count(*) into v_email_count
  from public.marketplace_quote_access_attempts
  where attempt_key = v_email_key
    and created_at > now() - interval '10 minutes';

  select count(*) into v_count
  from public.marketplace_quote_access_attempts
  where attempt_key = v_key
    and created_at > now() - interval '10 minutes';

  -- Enforce both a per-email/action cap across order-number variations and
  -- the narrower per-email/order/action cap.
  if v_email_count >= 8 or v_count >= 8 then
    return false;
  end if;

  insert into public.marketplace_quote_access_attempts(attempt_key)
  values (v_email_key), (v_key);
  return true;
end;
$function$;

revoke all on function public.allow_marketplace_quote_access_attempt(text,text,text)
  from public, anon, authenticated;

create or replace function public.lookup_marketplace_order_quote(
  p_order_number text,
  p_customer_email text
)
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog'
as $function$
declare
  v_order public.orders%rowtype;
begin
  if p_order_number is null or length(btrim(p_order_number)) < 4
     or length(p_order_number) > 40
     or p_customer_email is null or length(p_customer_email) > 254
     or p_customer_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  if not public.allow_marketplace_quote_access_attempt(
    p_order_number, p_customer_email, 'lookup'
  ) then
    -- Keep the public response indistinguishable from an unknown order.
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  select * into v_order
  from public.orders
  where order_number = upper(btrim(p_order_number))
    and lower(customer_email) = lower(btrim(p_customer_email));

  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  if v_order.quote_status = 'sent'
     and v_order.quote_expires_at is not null
     and v_order.quote_expires_at <= now() then
    update public.orders
    set quote_status = 'expired'
    where id = v_order.id and quote_status = 'sent';
    v_order.quote_status := 'expired';
  end if;

  return jsonb_build_object(
    'ok', true,
    'order_number', v_order.order_number,
    'service', v_order.service,
    'quantity', v_order.quantity,
    'unit_price', case when v_order.quote_status in ('sent', 'accepted') then v_order.unit_price else null end,
    'total_amount', case when v_order.quote_status in ('sent', 'accepted') then v_order.total_amount else null end,
    'currency', v_order.currency,
    'quote_status', v_order.quote_status,
    'quoted_at', v_order.quoted_at,
    'quote_expires_at', v_order.quote_expires_at,
    'quote_note', case when v_order.quote_status in ('sent', 'accepted') then v_order.quote_note else null end
  );
end;
$function$;

create or replace function public.respond_to_marketplace_order_quote(
  p_order_number text,
  p_customer_email text,
  p_decision text
)
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog'
as $function$
declare
  v_order public.orders%rowtype;
  v_next_status text;
begin
  if p_order_number is null or length(btrim(p_order_number)) < 4
     or length(p_order_number) > 40
     or p_customer_email is null or length(p_customer_email) > 254
     or p_customer_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
     or lower(btrim(coalesce(p_decision, ''))) not in ('accepted', 'rejected') then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  if not public.allow_marketplace_quote_access_attempt(
    p_order_number, p_customer_email, 'respond'
  ) then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  select * into v_order
  from public.orders
  where order_number = upper(btrim(p_order_number))
    and lower(customer_email) = lower(btrim(p_customer_email))
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  if v_order.quote_status <> 'sent' then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  if v_order.quote_expires_at is null or v_order.quote_expires_at <= now() then
    update public.orders set quote_status = 'expired' where id = v_order.id;
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  v_next_status := lower(btrim(p_decision));
  update public.orders
  set quote_status = v_next_status
  where id = v_order.id;

  return jsonb_build_object('ok', true, 'quote_status', v_next_status);
end;
$function$;

revoke all on function public.lookup_marketplace_order_quote(text,text) from public;
grant execute on function public.lookup_marketplace_order_quote(text,text) to anon, authenticated;
revoke all on function public.respond_to_marketplace_order_quote(text,text,text) from public;
grant execute on function public.respond_to_marketplace_order_quote(text,text,text) to anon, authenticated;
