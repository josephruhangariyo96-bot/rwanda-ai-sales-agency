-- Fail closed on manually asserted mining-profit settlement creation.
-- A payout reference and HTTPS URL are not independent provider verification.
-- Keep the RPC signature for compatibility; settlement creation stays disabled until
-- a server-authenticated provider event can be verified and deduplicated transactionally.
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
set search_path to ''
as $function$
begin
  if auth.uid() is null
    or not public.has_role(auth.uid(), 'admin'::public.app_role) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  raise exception 'Mining-profit settlement is blocked until an independently authenticated provider event verifies the contract, asset, gross reward, costs, net amount and unique transaction reference'
    using errcode = '55000';
end;
$function$;

commit;
