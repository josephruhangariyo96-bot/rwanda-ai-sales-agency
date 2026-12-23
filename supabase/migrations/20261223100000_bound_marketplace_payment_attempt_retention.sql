-- Bound stale marketplace payment-attempt cleanup for both public lookup and proof paths.
-- This is a reviewable candidate only: do not apply to production until migration
-- history drift is reconciled and the migration rehearsal plus DB tests pass.

create index if not exists marketplace_payment_access_attempts_attempted_at_idx
  on public.marketplace_payment_access_attempts (attempted_at);

create or replace function public.lookup_marketplace_order_payment(p_reference text,p_email text)
returns jsonb language plpgsql security definer set search_path = pg_catalog
as $$
declare
  v_email text := lower(btrim(coalesce(p_email,'')));
  v_payment public.marketplace_order_payments%rowtype;
  v_order public.orders%rowtype;
  v_settings public.site_settings%rowtype;
  v_hash text;
begin
  if length(v_email)>254 or v_email !~* '^[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}$' then
    return jsonb_build_object('ok',false,'error','not_found');
  end if;
  v_hash := encode(extensions.digest(v_email,'sha256'),'hex');
  perform pg_advisory_xact_lock(hashtextextended(v_hash,0));

  -- Delete at most 500 expired rows per request; concurrent requests skip
  -- rows another transaction is already cleaning.
  with stale as (
    select id
    from public.marketplace_payment_access_attempts
    where attempted_at < now()-interval '2 days'
    order by attempted_at
    limit 500
    for update skip locked
  )
  delete from public.marketplace_payment_access_attempts a
  using stale
  where a.id = stale.id;

  if (select count(*) from public.marketplace_payment_access_attempts
      where email_hash=v_hash and attempted_at>now()-interval '1 hour') >= 10 then
    return jsonb_build_object('ok',false,'error','rate_limited');
  end if;
  insert into public.marketplace_payment_access_attempts(email_hash) values(v_hash);
  select p.* into v_payment
  from public.marketplace_order_payments p
  join public.orders o on o.id=p.order_id
  where p.reference=upper(btrim(coalesce(p_reference,'')))
    and lower(o.customer_email)=v_email;
  if not found then
    return jsonb_build_object('ok',false,'error','not_found');
  end if;
  select * into v_order from public.orders where id=v_payment.order_id;
  select * into v_settings from public.site_settings where id=1;
  return jsonb_build_object(
    'ok',true,'reference',v_payment.reference,'service',v_order.service,
    'amount',v_payment.amount,'currency',v_payment.currency,'method',v_payment.method,'status',v_payment.status,
    'momo_number',v_settings.momo_number,'momo_account_name',v_settings.momo_account_name,
    'crypto_enabled',v_settings.crypto_enabled,
    'crypto_wallet_address',case when v_settings.crypto_enabled then v_settings.crypto_wallet_address else null end,
    'crypto_asset',v_settings.crypto_asset,'crypto_network',v_settings.crypto_network
  );
end;
$$;

create or replace function public.submit_marketplace_order_payment_proof(
  p_reference text,p_email text,p_payer_number text,p_transaction_reference text
) returns jsonb language plpgsql security definer set search_path = pg_catalog
as $$
declare
  v_email text := lower(btrim(coalesce(p_email,'')));
  v_payment public.marketplace_order_payments%rowtype;
  v_hash text;
  v_tx text := btrim(coalesce(p_transaction_reference,''));
  v_payer text := regexp_replace(btrim(coalesce(p_payer_number,'')), '[[:space:]-]', '', 'g');
begin
  if length(v_email)>254
     or v_email !~* '^[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}$'
     or length(v_tx)<8 or length(v_tx)>180 then
    return jsonb_build_object('ok',false,'error','invalid_input');
  end if;
  v_hash := encode(extensions.digest(v_email,'sha256'),'hex');
  perform pg_advisory_xact_lock(hashtextextended(v_hash,0));

  -- The proof path now shares the same bounded two-day retention cleanup.
  with stale as (
    select id
    from public.marketplace_payment_access_attempts
    where attempted_at < now()-interval '2 days'
    order by attempted_at
    limit 500
    for update skip locked
  )
  delete from public.marketplace_payment_access_attempts a
  using stale
  where a.id = stale.id;

  if (select count(*) from public.marketplace_payment_access_attempts
      where email_hash=v_hash and attempted_at>now()-interval '1 hour') >= 10 then
    return jsonb_build_object('ok',false,'error','rate_limited');
  end if;
  insert into public.marketplace_payment_access_attempts(email_hash) values(v_hash);
  select p.* into v_payment
  from public.marketplace_order_payments p
  join public.orders o on o.id=p.order_id
  where p.reference=upper(btrim(coalesce(p_reference,'')))
    and lower(o.customer_email)=v_email
  for update of p;
  if not found then
    return jsonb_build_object('ok',false,'error','not_found');
  end if;
  if v_payment.status <> 'pending' then
    return jsonb_build_object('ok',false,'error','invalid_state');
  end if;
  -- Method-specific proof rules: MoMo must include a valid Rwanda mobile
  -- number; crypto must not carry a MoMo payer number.
  if v_payment.method = 'momo' and v_payer !~ '^(\\+2507[0-9]{8}|07[0-9]{8})
    select 1 from public.marketplace_order_payments
    where lower(transaction_reference)=lower(v_tx)
  ) then
    return jsonb_build_object('ok',false,'error','duplicate_reference');
  end if;
  update public.marketplace_order_payments
  set status='submitted',
      payer_number=case when v_payment.method='momo' then v_payer else null end,
      transaction_reference=v_tx,
      submitted_at=now()
  where id=v_payment.id;
  return jsonb_build_object('ok',true,'status','submitted');
end;
$$;

revoke all on function public.lookup_marketplace_order_payment(text,text) from public;
revoke all on function public.submit_marketplace_order_payment_proof(text,text,text,text) from public;
grant execute on function public.lookup_marketplace_order_payment(text,text) to anon, authenticated;
grant execute on function public.submit_marketplace_order_payment_proof(text,text,text,text) to anon, authenticated;
 then
    return jsonb_build_object('ok',false,'error','invalid_payer_number');
  end if;
  if v_payment.method = 'crypto' and v_payer <> '' then
    return jsonb_build_object('ok',false,'error','unexpected_payer_number');
  end if;
  if exists (
    select 1 from public.marketplace_order_payments
    where lower(transaction_reference)=lower(v_tx)
  ) then
    return jsonb_build_object('ok',false,'error','duplicate_reference');
  end if;
  update public.marketplace_order_payments
  set status='submitted',
      payer_number=nullif(btrim(coalesce(p_payer_number,'')),''),
      transaction_reference=v_tx,
      submitted_at=now()
  where id=v_payment.id;
  return jsonb_build_object('ok',true,'status','submitted');
end;
$$;

revoke all on function public.lookup_marketplace_order_payment(text,text) from public;
revoke all on function public.submit_marketplace_order_payment_proof(text,text,text,text) from public;
grant execute on function public.lookup_marketplace_order_payment(text,text) to anon, authenticated;
grant execute on function public.submit_marketplace_order_payment_proof(text,text,text,text) to anon, authenticated;
