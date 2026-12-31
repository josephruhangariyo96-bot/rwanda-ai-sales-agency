begin;
select plan(10);

select ok(
  to_regprocedure('public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)') is not null,
  'mining settlement RPC remains present for controlled admin workflow'
);

select ok(
  position('administrator access required' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) > 0
  and position('has_role' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) > 0,
  'settlement RPC preserves the admin role guard'
);

select ok(
  position('provider-authenticated mining settlement is not configured' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) > 0,
  'manual settlement fails closed until provider-authenticated verification exists'
);

select ok(
  position('insert into public.crypto_mining_profit_settlements' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) = 0
  and position('insert into public.owner_commission_ledger' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) = 0
  and position('insert into public.crypto_referral_commissions' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) = 0,
  'unverified manual inputs cannot write profit or commission ledgers'
);

select ok(
  has_function_privilege('authenticated',
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)','EXECUTE')
  and not has_function_privilege('anon',
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)','EXECUTE'),
  'only authenticated role can reach the admin-guarded fail-closed RPC'
);

select ok(
  (select prosecdef from pg_proc
   where oid='public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure)
  and coalesce((select array_to_string(proconfig, ',') from pg_proc
   where oid='public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure),'')
   like '%search_path=%',
  'settlement RPC remains SECURITY DEFINER with a fixed search_path'
);

-- Use an existing admin fixture when available; create a temporary test admin only
-- when the migration replay database has no admin role. The surrounding transaction
-- rolls this fixture back.
do $$
declare
  v_admin uuid;
begin
  select user_id into v_admin
  from public.user_roles
  where role = 'admin'::public.app_role
  limit 1;

  if v_admin is null then
    v_admin := '30000000-0000-4000-8000-000000000088'::uuid;
    insert into auth.users (id, aud, role, email, created_at, updated_at)
    values (v_admin, 'authenticated', 'authenticated',
      'mining-settlement-admin-test@example.invalid', now(), now())
    on conflict (id) do nothing;

    insert into public.user_roles (user_id, role)
    values (v_admin, 'admin'::public.app_role);
  end if;

  perform set_config('test.mining_settlement_admin_id', v_admin::text, true);
end
$$;

select set_config(
  'test.mining_settlement_before_rows',
  (select count(*)::text from public.crypto_mining_profit_settlements),
  true
);
select set_config(
  'test.mining_settlement_before_owner_commissions',
  (select count(*)::text from public.owner_commission_ledger
   where module_key = 'crypto_harvest_hub'),
  true
);
select set_config(
  'test.mining_settlement_before_referral_commissions',
  (select count(*)::text from public.crypto_referral_commissions
   where source_provider = 'crypto_harvest_hub_settlement'),
  true
);

set local role authenticated;
select set_config('request.jwt.claim.sub', current_setting('test.mining_settlement_admin_id'), true);
select set_config(
  'request.jwt.claims',
  jsonb_build_object(
    'sub', current_setting('test.mining_settlement_admin_id'),
    'role', 'authenticated'
  )::text,
  true
);

select throws_ok(
  $$select public.admin_record_crypto_mining_profit_settlement(
    '30000000-0000-4000-8000-000000000099'::uuid,
    'test-provider-payout-reference',
    100::numeric,
    10::numeric,
    'https://example.invalid/provider-evidence'
  )$$,
  '55000',
  'Provider-authenticated mining settlement is not configured; manual profit values, references, and evidence URLs cannot credit member or commission ledgers',
  'an authenticated admin executes the settlement RPC but the RPC raises the fail-closed error'
);

reset role;

select is(
  (select count(*)::text from public.crypto_mining_profit_settlements),
  current_setting('test.mining_settlement_before_rows'),
  'failed admin settlement creates no mining settlement row'
);
select is(
  (select count(*)::text from public.owner_commission_ledger
   where module_key = 'crypto_harvest_hub'),
  current_setting('test.mining_settlement_before_owner_commissions'),
  'failed admin settlement creates no owner commission row'
);
select is(
  (select count(*)::text from public.crypto_referral_commissions
   where source_provider = 'crypto_harvest_hub_settlement'),
  current_setting('test.mining_settlement_before_referral_commissions'),
  'failed admin settlement creates no referral commission row'
);

select * from finish();
rollback;
