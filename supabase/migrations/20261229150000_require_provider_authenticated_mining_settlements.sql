-- Cash mining settlement must not trust admin-entered profit values or evidence URLs.
-- Keep settlement closed until a provider-authenticated event verifier is implemented.
begin;

create or replace function public.admin_record_crypto_mining_profit_settlement(
  p_purchase_request_id uuid,
  p_provider_payout_reference text,
  p_gross_profit_usd numeric,
  p_verified_costs_usd numeric,
  p_evidence_url text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := auth.uid();
begin
  if v_actor is null
    or not public.has_role(v_actor, 'admin'::public.app_role) then
    raise exception 'Administrator access required'
      using errcode = '42501';
  end if;

  raise exception
    'Provider-authenticated mining settlement is not configured; manual profit values, references, and evidence URLs cannot credit member or commission ledgers'
    using errcode = '55000';
end;
$function$;

revoke all on function public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)
  from public, anon;
grant execute on function public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)
  to authenticated;

comment on function public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text) is
  'Fail-closed: does not credit member wallets or owner commissions. Manual admin-entered profit/cost/reference/evidence cannot create cash mining settlements. Enable only after provider-authenticated payout event verification and replay protection are implemented.';

commit;
