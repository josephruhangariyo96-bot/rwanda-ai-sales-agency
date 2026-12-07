-- Authenticated members can read a bounded statement for themselves only.
-- This function is read-only and does not credit balances or initiate payouts.
create or replace function public.get_my_crypto_account_statement(
  p_limit integer default 50
) returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_statement jsonb;
begin
  if v_user_id is null then
    raise exception 'account_statement_auth_required' using errcode = '42501';
  end if;

  if p_limit is null or p_limit < 1 or p_limit > 100 then
    raise exception 'invalid_account_statement_limit' using errcode = '22023';
  end if;

  select jsonb_build_object(
    'as_of', now(),
    'balances', coalesce((
      select jsonb_agg(jsonb_build_object(
        'asset_symbol', b.asset_symbol,
        'available_amount', b.available_amount,
        'updated_at', b.updated_at
      ) order by b.asset_symbol)
      from public.crypto_member_balances b
      where b.user_id = v_user_id
    ), '[]'::jsonb),
    'reward_history', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id,
        'claim_id', r.claim_id,
        'asset_symbol', r.asset_symbol,
        'amount', r.amount,
        'entry_type', r.entry_type,
        'created_at', r.created_at
      ) order by r.created_at desc)
      from (
        select *
        from public.crypto_reward_ledger
        where user_id = v_user_id
        order by created_at desc
        limit p_limit
      ) r
    ), '[]'::jsonb),
    'claims', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id,
        'participation_id', c.participation_id,
        'opportunity_id', c.opportunity_id,
        'claimed_amount', c.claimed_amount,
        'asset_network', c.asset_network,
        'provider_event_id', c.provider_event_id,
        'transaction_hash', c.transaction_hash,
        'evidence_url', c.evidence_url,
        'member_note', c.member_note,
        'asset_symbol', c.asset_symbol,
        'verified_amount', c.verified_amount,
        'verified_asset_symbol', c.verified_asset_symbol,
        'status', c.status,
        'created_at', c.created_at,
        'admin_note', c.admin_note,
        'reviewed_at', c.reviewed_at
      ) order by c.created_at desc)
      from (
        select *
        from public.crypto_opportunity_claims
        where user_id = v_user_id
        order by created_at desc
        limit p_limit
      ) c
    ), '[]'::jsonb),
    'withdrawals', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', w.id,
        'amount', w.amount,
        'asset', w.asset,
        'network', w.network,
        'destination_address', w.destination_address,
        'status', w.status,
        'tx_hash', w.tx_hash,
        'provider_reference', w.provider_reference,
        'created_at', w.created_at
      ) order by w.created_at desc)
      from (
        select *
        from public.crypto_withdrawal_records
        where user_id = v_user_id
        order by created_at desc
        limit p_limit
      ) w
    ), '[]'::jsonb)
  ) into v_statement;

  return v_statement;
end;
$$;

revoke all on function public.get_my_crypto_account_statement(integer)
  from public, anon;
grant execute on function public.get_my_crypto_account_statement(integer)
  to authenticated;
