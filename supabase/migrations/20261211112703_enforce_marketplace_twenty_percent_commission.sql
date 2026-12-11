create or replace function public.admin_create_marketplace_payment_request(
  p_order_id uuid,
  p_method text,
  p_platform_fee_bps integer
)
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog'
as $function$
declare
  v_order public.orders%rowtype;
  v_ref text;
  v_payment public.marketplace_order_payments%rowtype;
begin
  if not public.has_role(auth.uid(), 'admin'::public.app_role) then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;
  if p_method not in ('momo','crypto') then
    raise exception 'Invalid payment method.' using errcode = '22023';
  end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if not found or v_order.total_amount <= 0 or v_order.status in ('cancelled','completed') then
    raise exception 'Order is not ready for payment.';
  end if;
  if exists (
    select 1 from public.marketplace_order_payments
    where order_id = p_order_id and status in ('pending','submitted')
  ) then
    raise exception 'An open payment request already exists for this order.';
  end if;
  v_ref := 'RAS-MKT-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12));
  insert into public.marketplace_order_payments(
    order_id, reference, method, amount, currency, platform_fee_bps
  )
  values (
    p_order_id, v_ref, p_method, v_order.total_amount, v_order.currency, 2000
  )
  returning * into v_payment;
  return jsonb_build_object(
    'ok',true,'reference',v_payment.reference,
    'amount',v_payment.amount,'currency',v_payment.currency,
    'platform_fee_percent',20
  );
end;
$function$;

create or replace function public.admin_update_marketplace_order_payment(
  p_payment_id uuid,
  p_status text,
  p_admin_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog'
as $function$
declare
  v_payment public.marketplace_order_payments%rowtype;
  v_platform numeric(14,2);
  v_settlement numeric(14,2);
begin
  if not public.has_role(auth.uid(), 'admin'::public.app_role) then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;
  if p_status not in ('verified','rejected') then
    raise exception 'Invalid payment status.';
  end if;
  select * into v_payment
  from public.marketplace_order_payments
  where id = p_payment_id for update;
  if not found or v_payment.status <> 'submitted' then
    raise exception 'Only submitted payments can be reviewed.';
  end if;
  if p_status = 'verified' then
    if v_payment.transaction_reference is null then
      raise exception 'Transaction reference is required.';
    end if;
    v_platform := round(v_payment.amount * 0.20, 2);
    v_settlement := v_payment.amount - v_platform;
    update public.marketplace_order_payments
      set status='verified', platform_fee_bps=2000, verified_at=now(),
          verified_by=auth.uid(),
          admin_notes=nullif(left(coalesce(p_admin_notes,''),2000),'')
      where id=p_payment_id;
    insert into public.marketplace_platform_revenue(
      payment_id,order_id,gross_received,platform_fee_bps,
      platform_revenue,provider_settlement,currency,confirmed_by
    )
    values(
      v_payment.id,v_payment.order_id,v_payment.amount,2000,
      v_platform,v_settlement,v_payment.currency,auth.uid()
    );
    update public.orders
      set status='confirmed',updated_at=now()
      where id=v_payment.order_id and status in ('pending','confirmed');
  else
    update public.marketplace_order_payments
      set status='rejected',
          admin_notes=nullif(left(coalesce(p_admin_notes,''),2000),'')
      where id=p_payment_id;
  end if;
  return jsonb_build_object(
    'ok',true,'status',p_status,
    'platform_fee_percent',case when p_status='verified' then 20 else null end
  );
end;
$function$;

create or replace function public.submit_marketplace_order_payment_proof(
  p_reference text,
  p_email text,
  p_payer_number text,
  p_transaction_reference text
)
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog'
as $function$
declare
  v_email text := lower(btrim(coalesce(p_email,'')));
  v_payment public.marketplace_order_payments%rowtype;
  v_hash text;
  v_tx text := btrim(coalesce(p_transaction_reference,''));
  v_payer text := btrim(coalesce(p_payer_number,''));
begin
  if length(v_email)>254
     or v_email !~* '^[A-Z0-9._%+\\-]+@[A-Z0-9.\\-]+\\.[A-Z]{2,}$'
     or length(v_tx)<8 or length(v_tx)>180 then
    return jsonb_build_object('ok',false,'error','invalid_input');
  end if;
  v_hash := encode(extensions.digest(v_email,'sha256'),'hex');
  perform pg_advisory_xact_lock(hashtextextended(v_hash,0));
  if (
    select count(*) from public.marketplace_payment_access_attempts
    where email_hash=v_hash and attempted_at>now()-interval '1 hour'
  ) >= 10 then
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
  if v_payment.method='momo'
     and v_payer !~ '^(\\+?2507[0-9]{8}|07[0-9]{8})$' then
    return jsonb_build_object('ok',false,'error','invalid_payer_number');
  end if;
  if v_payment.method='crypto' and v_payer <> '' then
    return jsonb_build_object('ok',false,'error','payer_number_not_applicable');
  end if;
  if exists(
    select 1 from public.marketplace_order_payments
    where lower(transaction_reference)=lower(v_tx)
  ) then
    return jsonb_build_object('ok',false,'error','duplicate_reference');
  end if;
  update public.marketplace_order_payments
    set status='submitted',
        payer_number=nullif(v_payer,''),
        transaction_reference=v_tx,
        submitted_at=now()
    where id=v_payment.id;
  return jsonb_build_object('ok',true,'status','submitted');
end;
$function$;
