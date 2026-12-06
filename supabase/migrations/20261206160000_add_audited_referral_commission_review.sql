alter table public.crypto_referral_commissions
  add column if not exists payout_reference text,
  add column if not exists paid_at timestamptz;

create or replace function public.admin_update_referral_commission(
  p_id uuid,
  p_status text,
  p_payout_reference text default null
)
returns void
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_old public.crypto_referral_commissions%rowtype;
begin
  if v_actor is null or not public.has_role(v_actor, 'admin'::public.app_role) then
    raise exception 'Forbidden: administrator access required.' using errcode = '42501';
  end if;
  if p_status not in ('approved', 'reversed', 'paid') then
    raise exception 'Unsupported commission status.' using errcode = '22023';
  end if;
  if p_payout_reference is not null and length(btrim(p_payout_reference)) > 200 then
    raise exception 'Payout reference is too long.' using errcode = '22023';
  end if;
  select * into v_old from public.crypto_referral_commissions where id = p_id for update;
  if not found then raise exception 'Commission record not found.' using errcode = 'P0002'; end if;
  if v_old.status in ('paid', 'reversed') then raise exception 'Paid or reversed commissions are closed.' using errcode = '55000'; end if;
  if p_status = 'paid' and (v_old.status <> 'approved' or p_payout_reference is null or length(btrim(p_payout_reference)) < 4) then
    raise exception 'Approve first and provide a real payment reference before marking paid.' using errcode = '22023';
  end if;
  if p_status = 'approved' and v_old.status <> 'pending' then raise exception 'Only pending commissions can be approved.' using errcode = '55000'; end if;
  if p_status = 'reversed' and v_old.status <> 'pending' then raise exception 'Only pending commissions can be reversed.' using errcode = '55000'; end if;
  update public.crypto_referral_commissions
  set status = p_status,
      payout_reference = case when p_status = 'paid' then btrim(p_payout_reference) else payout_reference end,
      paid_at = case when p_status = 'paid' then now() else paid_at end
  where id = p_id;
  insert into public.crypto_audit_events(actor_user_id, action, target_type, target_id, metadata)
  values (v_actor, 'referral_commission_status_updated', 'crypto_referral_commissions', p_id::text,
    jsonb_build_object('previous_status', v_old.status, 'new_status', p_status,
      'commission_amount', v_old.commission_amount, 'asset', v_old.asset,
      'payout_reference_provided', (p_status = 'paid')));
end;
$$;
revoke all on function public.admin_update_referral_commission(uuid, text, text) from public, anon;
grant execute on function public.admin_update_referral_commission(uuid, text, text) to authenticated;
