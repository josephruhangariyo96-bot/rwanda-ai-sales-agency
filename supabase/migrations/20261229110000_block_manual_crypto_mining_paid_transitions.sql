-- Keep mining withdrawals fail-closed until an authenticated provider/chain payout event exists.
-- Admins may approve or reject requests, but a reference or HTTPS URL cannot mark funds paid.
begin;

create or replace function public.admin_review_crypto_mining_profit_withdrawal(
  p_withdrawal_request_id uuid,
  p_decision text,
  p_provider_payout_reference text default null,
  p_payout_evidence_url text default null,
  p_admin_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := auth.uid();
  v_request public.crypto_mining_profit_withdrawal_requests%rowtype;
begin
  if v_actor is null or not public.has_role(v_actor, 'admin'::public.app_role) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;

  if p_withdrawal_request_id is null or p_decision is null
    or p_decision not in ('approve','reject','paid') then
    raise exception 'A valid withdrawal request and decision are required' using errcode = '22023';
  end if;

  if p_decision = 'paid' then
    raise exception 'Manual payout confirmation is disabled; an authenticated provider or chain event is required'
      using errcode = '55000';
  end if;

  select * into v_request
  from public.crypto_mining_profit_withdrawal_requests
  where id = p_withdrawal_request_id
  for update;

  if not found then
    raise exception 'Mining withdrawal request not found' using errcode = 'P0002';
  end if;

  if p_decision = 'approve' then
    if v_request.status = 'approved' then
      return jsonb_build_object('ok',true,'status','approved','idempotent_replay',true);
    end if;
    if v_request.status <> 'pending' then
      raise exception 'Only pending mining withdrawals can be approved' using errcode = '55000';
    end if;

    update public.crypto_mining_profit_withdrawal_requests
    set status='approved', reviewed_by=v_actor, reviewed_at=now(),
      admin_note=nullif(left(coalesce(p_admin_note,''),2000),'')
    where id=v_request.id;

  else
    if v_request.status = 'rejected' then
      return jsonb_build_object('ok',true,'status','rejected','idempotent_replay',true);
    end if;
    if v_request.status not in ('pending','approved') then
      raise exception 'Only pending or approved mining withdrawals can be rejected' using errcode = '55000';
    end if;

    update public.crypto_mining_profit_withdrawal_requests
    set status='rejected', reviewed_by=v_actor, reviewed_at=now(),
      admin_note=nullif(left(coalesce(p_admin_note,''),2000),'')
    where id=v_request.id;

    update public.crypto_referral_commissions
    set status='reversed'
    where source_provider='crypto_harvest_hub_withdrawal'
      and provider_event_id=v_request.request_reference::text
      and status in ('pending','approved');

    update public.owner_commission_ledger
    set status='reversed', reversed_at=now()
    where owner_user_id=v_request.owner_user_id
      and source_table='crypto_mining_profit_withdrawal_requests'
      and source_id=v_request.id
      and status in ('pending','approved');
  end if;

  insert into public.crypto_audit_events(
    actor_user_id,action,target_type,target_id,metadata
  ) values (
    v_actor,'mining_profit_withdrawal_' || case when p_decision='approve' then 'approved' else 'rejected' end,
    'crypto_mining_profit_withdrawal_requests',v_request.id::text,
    jsonb_build_object(
      'request_reference',v_request.request_reference,
      'member_user_id',v_request.member_user_id,
      'decision',p_decision,
      'payout_currency',v_request.payout_currency,
      'payout_amount',v_request.payout_amount
    )
  );

  return jsonb_build_object(
    'ok',true,'withdrawal_request_id',v_request.id,
    'status',case when p_decision='approve' then 'approved' else 'rejected' end
  );
end;
$function$;

revoke all on function public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)
  from public,anon;
grant execute on function public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)
  to authenticated;

comment on function public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text) is
  'Admin may approve/reject mining withdrawal requests. Manual paid transitions are disabled until authenticated provider/chain payout confirmation is implemented.';

commit;
