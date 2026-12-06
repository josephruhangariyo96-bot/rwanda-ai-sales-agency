create or replace function public.admin_review_crypto_reward_claim(
  p_actor_user_id uuid,
  p_claim_id uuid,
  p_status text,
  p_verified_amount numeric default null,
  p_verified_asset_symbol text default null,
  p_admin_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_claim public.crypto_opportunity_claims%rowtype;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Forbidden: trusted server execution required';
  end if;

  if p_actor_user_id is null or not exists (
    select 1
    from public.user_roles
    where user_id = p_actor_user_id
      and role = 'admin'::public.app_role
  ) then
    raise exception 'Forbidden: administrator access required';
  end if;

  if p_status not in ('reviewing', 'confirmed', 'rejected') then
    raise exception 'Invalid claim review status';
  end if;

  select *
  into v_claim
  from public.crypto_opportunity_claims
  where id = p_claim_id
  for update;

  if not found then
    raise exception 'Claim not found';
  end if;

  if v_claim.status in ('confirmed', 'rejected') then
    raise exception 'This claim has already been finalized';
  end if;

  if p_status = 'confirmed' then
    if p_verified_amount is null or p_verified_amount <= 0
      or nullif(trim(p_verified_asset_symbol), '') is null then
      raise exception 'Confirmed claims require a positive verified amount and asset symbol';
    end if;

    if v_claim.provider_event_id is null and v_claim.transaction_hash is null then
      raise exception 'A provider event ID or transaction hash is required for confirmation';
    end if;
  end if;

  update public.crypto_opportunity_claims
  set
    status = p_status,
    verified_amount = case when p_status = 'confirmed' then p_verified_amount else null end,
    verified_asset_symbol = case when p_status = 'confirmed' then upper(trim(p_verified_asset_symbol)) else null end,
    admin_note = nullif(trim(p_admin_note), ''),
    reviewed_by = p_actor_user_id,
    reviewed_at = now()
  where id = p_claim_id;

  insert into public.crypto_audit_events (
    actor_user_id,
    action,
    target_type,
    target_id,
    metadata
  )
  values (
    p_actor_user_id,
    'crypto_reward_claim_' || p_status,
    'crypto_opportunity_claim',
    p_claim_id::text,
    jsonb_build_object(
      'member_id', v_claim.user_id,
      'opportunity_id', v_claim.opportunity_id,
      'verified_amount', case when p_status = 'confirmed' then p_verified_amount else null end,
      'verified_asset_symbol', case when p_status = 'confirmed' then upper(trim(p_verified_asset_symbol)) else null end
    )
  );
end;
$$;

revoke all on function public.admin_review_crypto_reward_claim(uuid, uuid, text, numeric, text, text) from public, anon, authenticated;
grant execute on function public.admin_review_crypto_reward_claim(uuid, uuid, text, numeric, text, text) to service_role;
