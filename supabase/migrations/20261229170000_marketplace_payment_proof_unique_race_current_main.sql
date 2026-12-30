-- Convert the final unique-index race into the same stable API error as the pre-check.
-- Preserve the existing guest lookup, rate limit, pending-state and payment-method checks.
begin;

create or replace function public.submit_marketplace_order_payment_proof(
  p_reference text,
  p_email text,
  p_payer_number text,
  p_transaction_reference text
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_payment public.marketplace_order_payments%rowtype;
  v_hash text;
  v_tx text := btrim(coalesce(p_transaction_reference, ''));
  v_payer text := regexp_replace(btrim(coalesce(p_payer_number, '')), '[[:space:]-]', '', 'g');
  v_constraint_name text;
begin
  if length(v_email) > 254
     or v_email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$'
     or length(v_tx) < 8
     or length(v_tx) > 180 then
    return jsonb_build_object('ok', false, 'error', 'invalid_input');
  end if;

  v_hash := encode(extensions.digest(v_email, 'sha256'), 'hex');
  perform pg_advisory_xact_lock(hashtextextended(v_hash, 0));

  with stale as (
    select id
    from public.marketplace_payment_access_attempts
    where attempted_at < now() - interval '2 days'
    order by attempted_at
    limit 500
    for update skip locked
  )
  delete from public.marketplace_payment_access_attempts a
  using stale
  where a.id = stale.id;

  if (
    select count(*)
    from public.marketplace_payment_access_attempts
    where email_hash = v_hash
      and attempted_at > now() - interval '1 hour'
  ) >= 10 then
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;

  insert into public.marketplace_payment_access_attempts(email_hash)
  values (v_hash);

  select p.* into v_payment
  from public.marketplace_order_payments p
  join public.orders o on o.id = p.order_id
  where p.reference = upper(btrim(coalesce(p_reference, '')))
    and lower(o.customer_email) = v_email
  for update of p;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  if v_payment.status <> 'pending' then
    return jsonb_build_object('ok', false, 'error', 'invalid_state');
  end if;

  if v_payment.method = 'momo'
     and v_payer !~ '^([+]?(2507[0-9]{8})|07[0-9]{8})$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_payer_number');
  end if;

  if v_payment.method = 'crypto'
     and v_payer <> '' then
    return jsonb_build_object('ok', false, 'error', 'payer_number_not_applicable');
  end if;

  if exists (
    select 1
    from public.marketplace_order_payments
    where lower(transaction_reference) = lower(v_tx)
  ) then
    return jsonb_build_object('ok', false, 'error', 'duplicate_reference');
  end if;

  -- The unique index remains authoritative when concurrent requests race.
  begin
    update public.marketplace_order_payments
    set status = 'submitted',
        payer_number = case when v_payment.method = 'momo' then nullif(v_payer, '') else null end,
        transaction_reference = v_tx,
        submitted_at = now()
    where id = v_payment.id;
  exception
    when unique_violation then
      get stacked diagnostics v_constraint_name = constraint_name;
      if v_constraint_name = 'marketplace_order_payments_unique_transaction' then
        return jsonb_build_object('ok', false, 'error', 'duplicate_reference');
      end if;
      raise;
  end;

  return jsonb_build_object('ok', true, 'status', 'submitted');
end;
$$;

do $assert$
begin
  if not exists (
    select 1
    from pg_indexes
    where schemaname = 'public'
      and tablename = 'marketplace_order_payments'
      and indexname = 'marketplace_order_payments_unique_transaction'
      and indexdef ilike '%unique%'
      and indexdef ilike '%lower(transaction_reference)%'
  ) then
    raise exception 'Required unique transaction-reference index is missing';
  end if;
end;
$assert$;

commit;
 then
    return jsonb_build_object('ok', false, 'error', 'invalid_payer_number');
  end if;

  if v_payment.method = 'crypto'
     and btrim(coalesce(p_payer_number, '')) <> '' then
    return jsonb_build_object('ok', false, 'error', 'payer_number_not_applicable');
  end if;

  if exists (
    select 1
    from public.marketplace_order_payments
    where lower(transaction_reference) = lower(v_tx)
  ) then
    return jsonb_build_object('ok', false, 'error', 'duplicate_reference');
  end if;

  -- The unique index remains authoritative when concurrent requests race.
  begin
    update public.marketplace_order_payments
    set status = 'submitted',
        payer_number = nullif(btrim(coalesce(p_payer_number, '')), ''),
        transaction_reference = v_tx,
        submitted_at = now()
    where id = v_payment.id;
  exception
    when unique_violation then
      get stacked diagnostics v_constraint_name = constraint_name;
      if v_constraint_name = 'marketplace_order_payments_unique_transaction' then
        return jsonb_build_object('ok', false, 'error', 'duplicate_reference');
      end if;
      raise;
  end;

  return jsonb_build_object('ok', true, 'status', 'submitted');
end;
$$;

do $assert$
begin
  if not exists (
    select 1
    from pg_indexes
    where schemaname = 'public'
      and tablename = 'marketplace_order_payments'
      and indexname = 'marketplace_order_payments_unique_transaction'
      and indexdef ilike '%unique%'
      and indexdef ilike '%lower(transaction_reference)%'
  ) then
    raise exception 'Required unique transaction-reference index is missing';
  end if;
end;
$assert$;

commit;
 then
    return jsonb_build_object('ok', false, 'error', 'invalid_payer_number');
  end if;

  if v_payment.method = 'crypto'
     and v_payer <> '' then
    return jsonb_build_object('ok', false, 'error', 'payer_number_not_applicable');
  end if;

  if exists (
    select 1
    from public.marketplace_order_payments
    where lower(transaction_reference) = lower(v_tx)
  ) then
    return jsonb_build_object('ok', false, 'error', 'duplicate_reference');
  end if;

  -- The unique index remains authoritative when concurrent requests race.
  begin
    update public.marketplace_order_payments
    set status = 'submitted',
        payer_number = case when v_payment.method = 'momo' then nullif(v_payer, '') else null end,
        transaction_reference = v_tx,
        submitted_at = now()
    where id = v_payment.id;
  exception
    when unique_violation then
      get stacked diagnostics v_constraint_name = constraint_name;
      if v_constraint_name = 'marketplace_order_payments_unique_transaction' then
        return jsonb_build_object('ok', false, 'error', 'duplicate_reference');
      end if;
      raise;
  end;

  return jsonb_build_object('ok', true, 'status', 'submitted');
end;
$$;

do $assert$
begin
  if not exists (
    select 1
    from pg_indexes
    where schemaname = 'public'
      and tablename = 'marketplace_order_payments'
      and indexname = 'marketplace_order_payments_unique_transaction'
      and indexdef ilike '%unique%'
      and indexdef ilike '%lower(transaction_reference)%'
  ) then
    raise exception 'Required unique transaction-reference index is missing';
  end if;
end;
$assert$;

commit;
 then
    return jsonb_build_object('ok', false, 'error', 'invalid_payer_number');
  end if;

  if v_payment.method = 'crypto'
     and btrim(coalesce(p_payer_number, '')) <> '' then
    return jsonb_build_object('ok', false, 'error', 'payer_number_not_applicable');
  end if;

  if exists (
    select 1
    from public.marketplace_order_payments
    where lower(transaction_reference) = lower(v_tx)
  ) then
    return jsonb_build_object('ok', false, 'error', 'duplicate_reference');
  end if;

  -- The unique index remains authoritative when concurrent requests race.
  begin
    update public.marketplace_order_payments
    set status = 'submitted',
        payer_number = nullif(btrim(coalesce(p_payer_number, '')), ''),
        transaction_reference = v_tx,
        submitted_at = now()
    where id = v_payment.id;
  exception
    when unique_violation then
      get stacked diagnostics v_constraint_name = constraint_name;
      if v_constraint_name = 'marketplace_order_payments_unique_transaction' then
        return jsonb_build_object('ok', false, 'error', 'duplicate_reference');
      end if;
      raise;
  end;

  return jsonb_build_object('ok', true, 'status', 'submitted');
end;
$$;

do $assert$
begin
  if not exists (
    select 1
    from pg_indexes
    where schemaname = 'public'
      and tablename = 'marketplace_order_payments'
      and indexname = 'marketplace_order_payments_unique_transaction'
      and indexdef ilike '%unique%'
      and indexdef ilike '%lower(transaction_reference)%'
  ) then
    raise exception 'Required unique transaction-reference index is missing';
  end if;
end;
$assert$;

commit;
