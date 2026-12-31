-- Execution-level regression: an authenticated administrator cannot create
-- mining settlements from manually supplied values until provider verification exists.
begin;
select plan(6);

do $$
declare
  v_admin uuid;
begin
  select user_id into v_admin
  from public.user_roles
  where role = 'admin'::public.app_role
  order by user_id
  limit 1;

  if v_admin is null then
    v_admin := '30000000-0000-4000-8000-000000000688'::uuid;
    insert into auth.users (id, aud, role, email, created_at, updated_at)
    values (v_admin, 'authenticated', 'authenticated',
      'mining-settlement-admin-test@example.invalid', now(), now())
    on conflict (id) do nothing;

    insert into public.user_roles (user_id, role)
    values (v_admin, 'admin'::public.app_role)
    on conflict (user_id, role) do nothing;
  end if;

  perform set_config('test.mining_settlement_admin_id', v_admin::text, true);
  perform set_config('test.mining_settlement_before_count',
    (select count(*)::text from public.crypto_mining_profit_settlements), true);
  perform set_config('test.mining_owner_commission_before_count',
    (select count(*)::text from public.owner_commission_ledger
      where module_key = 'crypto_harvest_hub'
        and source_table = 'crypto_mining_profit_settlements'), true);
  perform set_config('test.mining_referral_commission_before_count',
    (select count(*)::text from public.crypto_referral_commissions
      where source_provider = 'crypto_harvest_hub_settlement'), true);
  perform set_config('test.mining_wallet_before_count',
    (select count(*)::text from public.wallet_ledger
      where entry_type = 'mining_profit'), true);
end
$$;

set local role authenticated;
select set_config('request.jwt.claim.sub', current_setting('test.mining_settlement_admin_id'), true);
select set_config('request.jwt.claims',
  jsonb_build_object(
    'sub', current_setting('test.mining_settlement_admin_id'),
    'role', 'authenticated'
  )::text, true);

select throws_ok(
  $call$select public.admin_record_crypto_mining_profit_settlement(
    null, 'manual-test-reference', 100, 10, 'https://example.invalid/evidence'
  )$call$,
  '55000',
  'Provider-authenticated mining settlement is not configured; manual profit values, references, and evidence URLs cannot credit member or commission ledgers',
  'authenticated admin cannot settle mining profit without provider-authenticated evidence'
);

select throws_ok(
  $call$select public.admin_review_crypto_mining_profit_withdrawal(
    '30000000-0000-4000-8000-000000000699'::uuid,
    'paid',
    'manual-test-payout',
    'https://example.invalid/payout',
    'manual test'
  )$call$,
  '55000',
  'Manual payout confirmation is disabled; an authenticated provider or chain event is required',
  'authenticated admin cannot mark a mining withdrawal paid without an authenticated payout event'
);

reset role;

select is(
  (select count(*) from public.crypto_mining_profit_settlements),
  current_setting('test.mining_settlement_before_count')::bigint,
  'failed admin settlement creates no mining settlement row'
);
select is(
  (select count(*) from public.owner_commission_ledger
    where module_key = 'crypto_harvest_hub'
      and source_table = 'crypto_mining_profit_settlements'),
  current_setting('test.mining_owner_commission_before_count')::bigint,
  'failed admin settlement creates no owner commission'
);
select is(
  (select count(*) from public.crypto_referral_commissions
    where source_provider = 'crypto_harvest_hub_settlement'),
  current_setting('test.mining_referral_commission_before_count')::bigint,
  'failed admin settlement creates no referral commission'
);
select is(
  (select count(*) from public.wallet_ledger where entry_type = 'mining_profit'),
  current_setting('test.mining_wallet_before_count')::bigint,
  'failed admin settlement creates no member mining wallet credit'
);

select * from finish();
rollback;
