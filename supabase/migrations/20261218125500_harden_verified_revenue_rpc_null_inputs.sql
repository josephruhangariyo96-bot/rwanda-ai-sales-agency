-- Fail closed when privileged verified-revenue RPC arguments are NULL.
-- Also pin SECURITY DEFINER name resolution to an empty search_path.
create or replace function public.admin_record_module_verified_revenue(
  p_module_key text,
  p_member_user_id uuid,
  p_gross_amount numeric,
  p_eligible_net_amount numeric,
  p_currency text,
  p_payment_method text,
  p_payment_reference text,
  p_fulfillment_reference text,
  p_evidence jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'admin') then
    raise exception 'Admin access required';
  end if;

  if p_module_key is null or p_module_key not in (
    'business_hub',
    'ai_world_studio',
    'jobs_careers',
    'automation_studio',
    'agency_services',
    'subscriptions'
  ) then
    raise exception 'Unsupported module for this revenue pipeline';
  end if;

  if p_member_user_id is null
    or p_gross_amount is null
    or p_eligible_net_amount is null
    or p_gross_amount <= 0
    or p_eligible_net_amount <= 0
    or p_eligible_net_amount > p_gross_amount
    or p_currency is null
    or p_currency !~ '^[A-Z0-9]{2,12}$'
    or p_payment_method is null
    or p_payment_method not in ('mtn_momo', 'usdt_trc20', 'bank_transfer', 'other')
    or nullif(btrim(p_payment_reference), '') is null
    or nullif(btrim(p_fulfillment_reference), '') is null
    or jsonb_typeof(coalesce(p_evidence, '{}'::jsonb)) <> 'object'
    or nullif(btrim(coalesce(p_evidence, '{}'::jsonb)->>'evidence_note'), '') is null
  then
    raise exception 'Valid payment and fulfillment evidence is required';
  end if;

  if not exists (select 1 from auth.users where id = p_member_user_id) then
    raise exception 'Member account not found';
  end if;

  if not exists (
    select 1
    from public.member_module_access
    where user_id = p_member_user_id
      and module_key = p_module_key
      and active = true
  ) then
    raise exception 'Member does not have active access to this module';
  end if;

  insert into public.module_verified_revenue_events (
    module_key,
    member_user_id,
    gross_amount,
    eligible_net_amount,
    currency,
    payment_method,
    payment_reference,
    fulfillment_reference,
    evidence,
    verified_by
  )
  values (
    p_module_key,
    p_member_user_id,
    p_gross_amount,
    p_eligible_net_amount,
    p_currency,
    p_payment_method,
    btrim(p_payment_reference),
    btrim(p_fulfillment_reference),
    coalesce(p_evidence, '{}'::jsonb),
    auth.uid()
  )
  on conflict (payment_method, payment_reference) do nothing
  returning id into v_id;

  if v_id is null then
    select id into v_id
    from public.module_verified_revenue_events
    where payment_method = p_payment_method
      and payment_reference = btrim(p_payment_reference)
      and module_key = p_module_key
      and fulfillment_reference = btrim(p_fulfillment_reference)
      and member_user_id = p_member_user_id
      and gross_amount = p_gross_amount
      and eligible_net_amount = p_eligible_net_amount
      and currency = p_currency;

    if v_id is null then
      raise exception 'Duplicate payment and fulfillment references conflict with an existing revenue event';
    end if;
  end if;

  return v_id;
end;
$$;

revoke all on function public.admin_record_module_verified_revenue(
  text, uuid, numeric, numeric, text, text, text, text, jsonb
) from public, anon;
grant execute on function public.admin_record_module_verified_revenue(
  text, uuid, numeric, numeric, text, text, text, text, jsonb
) to authenticated;
