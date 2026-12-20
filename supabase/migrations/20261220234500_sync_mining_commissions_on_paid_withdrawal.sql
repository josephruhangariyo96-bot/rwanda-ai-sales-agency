-- Keep member mining withdrawal and both commission ledgers in the same paid state.
-- Only an admin-confirmed external payout reference and HTTPS evidence can mark them paid.
create unique index if not exists crypto_referral_mining_withdrawal_payout_ref_uidx
  on public.crypto_referral_commissions (payout_reference)
  where source_provider = 'crypto_harvest_hub_withdrawal'
    and status = 'paid'
    and payout_reference is not null;

create unique index if not exists owner_mining_withdrawal_payout_ref_uidx
  on public.owner_commission_ledger (payout_reference)
  where source_table = 'crypto_mining_profit_withdrawal_requests'
    and status = 'paid'
    and payout_reference is not null;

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
  v_reference text := btrim(coalesce(p_provider_payout_reference, ''));
  v_evidence text := btrim(coalesce(p_payout_evidence_url, ''));
  v_rows integer;
begin
  if v_actor is null
    or not public.has_role(v_actor, 'admin'::public.app_role) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if p_withdrawal_request_id is null
    or p_decision is null
    or p_decision not in ('approve','reject','paid') then
    raise exception 'A valid withdrawal request and decision are required'
      using errcode = '22023';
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
      return jsonb_build_object('ok', true, 'status', 'approved', 'idempotent_replay', true);
    end if;
    if v_request.status <> 'pending' then
      raise exception 'Only pending mining withdrawals can be approved'
        using errcode = '55000';
    end if;

    update public.crypto_mining_profit_withdrawal_requests
    set status = 'approved', reviewed_by = v_actor, reviewed_at = now(),
        admin_note = nullif(left(coalesce(p_admin_note,''),2000),'')
    where id = v_request.id;

    update public.crypto_referral_commissions
    set status = 'approved', verified_by = v_actor, verified_at = now()
    where source_provider = 'crypto_harvest_hub_withdrawal'
      and provider_event_id = v_request.request_reference::text
      and status = 'pending';

    update public.owner_commission_ledger
    set status = 'approved', approved_at = now()
    where owner_user_id = v_request.owner_user_id
      and source_table = 'crypto_mining_profit_withdrawal_requests'
      and source_id = v_request.id
      and status = 'pending';

  elsif p_decision = 'reject' then
    if v_request.status = 'rejected' then
      return jsonb_build_object('ok', true, 'status', 'rejected', 'idempotent_replay', true);
    end if;
    if v_request.status not in ('pending','approved') then
      raise exception 'Only pending or approved mining withdrawals can be rejected'
        using errcode = '55000';
    end if;

    update public.crypto_mining_profit_withdrawal_requests
    set status = 'rejected', reviewed_by = v_actor, reviewed_at = now(),
        admin_note = nullif(left(coalesce(p_admin_note,''),2000),'')
    where id = v_request.id;

    update public.crypto_referral_commissions
    set status = 'reversed'
    where source_provider = 'crypto_harvest_hub_withdrawal'
      and provider_event_id = v_request.request_reference::text
      and status in ('pending','approved');

    update public.owner_commission_ledger
    set status = 'reversed', reversed_at = now()
    where owner_user_id = v_request.owner_user_id
      and source_table = 'crypto_mining_profit_withdrawal_requests'
      and source_id = v_request.id
      and status in ('pending','approved');

  else
    if v_request.status = 'paid'
      and v_request.provider_payout_reference = v_reference
      and v_request.payout_evidence_url = v_evidence then
      return jsonb_build_object('ok', true, 'status', 'paid', 'idempotent_replay', true);
    end if;
    if v_request.status <> 'approved'
      or length(v_reference) not between 3 and 180
      or v_evidence !~ '^https://'
      or length(v_evidence) not between 10 and 2000 then
      raise exception 'Approved request, payout reference and HTTPS evidence are required'
        using errcode = '22023';
    end if;

    -- Each linked commission must exist and still be approved. Any mismatch raises
    -- inside this transaction, rolling back all changes and preventing partial settlement.
    update public.crypto_referral_commissions
    set status = 'paid',
        payout_reference = v_reference,
        evidence_url = v_evidence,
        paid_at = now()
    where source_provider = 'crypto_harvest_hub_withdrawal'
      and provider_event_id = v_request.request_reference::text
      and referred_user_id = v_request.member_user_id
      and referrer_user_id = v_request.referrer_user_id
      and status = 'approved';
    get diagnostics v_rows = row_count;
    if v_rows <> 1 then
      raise exception 'Expected exactly one approved referral commission; found %', v_rows
        using errcode = '55000';
    end if;

    update public.owner_commission_ledger
    set status = 'paid',
        payout_reference = v_reference,
        paid_at = now(),
        evidence = coalesce(evidence, '{}'::jsonb) || jsonb_build_object(
          'member_withdrawal_payout_reference', v_reference,
          'member_withdrawal_payout_evidence_url', v_evidence,
          'member_withdrawal_paid_at', now()
        )
    where owner_user_id = v_request.owner_user_id
      and source_table = 'crypto_mining_profit_withdrawal_requests'
      and source_id = v_request.id
      and status = 'approved';
    get diagnostics v_rows = row_count;
    if v_rows <> 1 then
      raise exception 'Expected exactly one approved owner commission; found %', v_rows
        using errcode = '55000';
    end if;

    update public.crypto_mining_profit_withdrawal_requests
    set status = 'paid',
        provider_payout_reference = v_reference,
        payout_evidence_url = v_evidence,
        paid_at = now(),
        admin_note = nullif(left(coalesce(p_admin_note,''),2000),'')
    where id = v_request.id;
  end if;

  insert into public.crypto_audit_events (
    actor_user_id, action, target_type, target_id, metadata
  ) values (
    v_actor, 'mining_profit_withdrawal_' ||
      case when p_decision = 'paid' then 'paid' else p_decision || 'd' end,
    'crypto_mining_profit_withdrawal_requests', v_request.id::text,
    jsonb_build_object(
      'request_reference', v_request.request_reference,
      'member_user_id', v_request.member_user_id,
      'decision', p_decision,
      'payout_currency', v_request.payout_currency,
      'payout_amount', v_request.payout_amount,
      'provider_payout_reference', case when p_decision = 'paid' then v_reference else null end
    )
  );

  return jsonb_build_object(
    'ok', true,
    'withdrawal_request_id', v_request.id,
    'status', case when p_decision = 'paid' then 'paid' else p_decision || 'd' end
  );
end;
$function$;

revoke all on function public.admin_review_crypto_mining_profit_withdrawal(
  uuid, text, text, text, text
) from public, anon;
grant execute on function public.admin_review_crypto_mining_profit_withdrawal(
  uuid, text, text, text, text
) to authenticated;

comment on function public.admin_review_crypto_mining_profit_withdrawal(
  uuid, text, text, text, text
) is
  'Admin-only approval, rejection or evidence-backed payout confirmation for mining-specific withdrawals. A paid confirmation atomically marks the member withdrawal, referral commission and owner commission paid with one external reference and HTTPS evidence. Rejection reverses pending commissions; paid requests remain reserved.';
