-- Regression checks for mining settlement-time commission allocation.
-- The settlement trigger is installed, but the admin settlement RPC remains fail-closed
-- until provider-authenticated reward and payout verification is implemented.
begin;

select plan(27);

select ok(
  to_regclass('public.crypto_mining_platform_revenue') is not null,
  'legacy mining purchase revenue table remains available for compatibility'
);

select ok(
  to_regclass('public.crypto_mining_profit_settlements') is not null,
  'verified mining profit settlement ledger exists'
);

select ok(
  to_regprocedure('public.capture_crypto_mining_profit_owner_commission()') is not null,
  'settlement-time commission trigger function exists for verified settlement rows'
);

select ok(
  not exists (
    select 1 from pg_trigger t
    join pg_class c on c.oid=t.tgrelid
    join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public'
      and c.relname='crypto_mining_platform_revenue'
      and t.tgname='crypto_mining_platform_revenue_owner_commission'
      and not t.tgisinternal
  ),
  'contract purchase revenue does not trigger mining commission'
);

select ok(
  exists (
    select 1 from pg_trigger t
    join pg_class c on c.oid=t.tgrelid
    join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public'
      and c.relname='crypto_mining_profit_settlements'
      and t.tgname='crypto_mining_profit_owner_commission'
      and not t.tgisinternal
  )
  and position('insert into public.owner_commission_ledger' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0
  and position('wallet_ledger' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) = 0,
  'verified settlement allocates commission once without an early general-wallet credit'
);

select ok(
  to_regprocedure('public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)') is not null,
  'admin-only provider-evidence settlement RPC remains available'
);

select ok(
  position('wallet_ledger' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) = 0
  and position('owner_commission_ledger' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) = 0,
  'settlement RPC records evidence without writing wallet or owner commission ledgers'
);

select ok(
  not has_function_privilege('anon','public.capture_crypto_mining_profit_owner_commission()','EXECUTE')
  and not has_function_privilege('authenticated','public.capture_crypto_mining_profit_owner_commission()','EXECUTE'),
  'retired trigger function is not directly executable by API roles'
);

select ok(
  position('v_expected_owner := round(new.net_profit_usd * 0.20, 8)' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0
  and position('v_expected_member := round(new.net_profit_usd - v_expected_owner - v_expected_referral, 8)' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0,
  'no eligible referrer allocation is 20% owner and 80% member from verified net profit'
);

select ok(
  position('v_expected_owner := round(new.net_profit_usd * 0.15, 8)' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0
  and position('v_expected_referral := round(new.net_profit_usd * 0.05, 8)' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0,
  'eligible referrer allocation is 15% owner, 5% referrer and 80% member'
);

select ok(
  position('u.email_confirmed_at is not null' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0
  and position('u.deleted_at is null' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0
  and position('u.banned_until is null or u.banned_until <= now()' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0,
  'referrer must be confirmed, not deleted and not currently banned'
);

select ok(
  position('provider-authenticated mining settlement is not configured' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) > 0
  and position('raise exception' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) > 0
  and position('insert into' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) = 0,
  'final settlement RPC remains fail-closed and cannot create cash profit from manual evidence'
);

select ok(
  not has_function_privilege('anon','public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)','EXECUTE')
  and has_function_privilege('authenticated','public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)','EXECUTE'),
  'settlement RPC is unavailable to anon and performs its admin check for authenticated callers'
);

-- pgTAP finish() is intentionally deferred until all structural and transaction-level assertions run.


-- Transaction-level commission allocation: no-referrer and eligible-referrer cases.
-- These rows are test-only and are rolled back at the end of this file.
insert into auth.users (id, aud, role, email, email_confirmed_at, created_at, updated_at)
values
 ('30000000-0000-4000-8000-000000000681','authenticated','authenticated','mining-owner-681@example.invalid',now(),now(),now()),
 ('30000000-0000-4000-8000-000000000682','authenticated','authenticated','mining-member-no-ref-682@example.invalid',now(),now(),now()),
 ('30000000-0000-4000-8000-000000000683','authenticated','authenticated','mining-member-ref-683@example.invalid',now(),now(),now()),
 ('30000000-0000-4000-8000-000000000684','authenticated','authenticated','mining-referrer-684@example.invalid',now(),now(),now()),
 ('30000000-0000-4000-8000-000000000685','authenticated','authenticated','mining-banned-referrer-685@example.invalid',now(),now(),now()),
 ('30000000-0000-4000-8000-000000000686','authenticated','authenticated','mining-member-inactive-ref-686@example.invalid',now(),now(),now())
on conflict (id) do nothing;

update auth.users set banned_until = now() + interval '1 day'
where id = '30000000-0000-4000-8000-000000000685';

insert into public.owner_commission_settings
  (singleton, owner_user_id, commission_rate_bps, commission_basis, active)
values (true, '30000000-0000-4000-8000-000000000681', 2000, 'net_agency_revenue', true)
on conflict (singleton) do update
set owner_user_id = excluded.owner_user_id,
    commission_rate_bps = excluded.commission_rate_bps,
    commission_basis = excluded.commission_basis,
    active = excluded.active;

insert into public.crypto_referral_codes (user_id, referral_code)
values ('30000000-0000-4000-8000-000000000684', 'MININGREF684'),
 ('30000000-0000-4000-8000-000000000685', 'MININGREF685')
on conflict (user_id) do update set referral_code = excluded.referral_code;

insert into public.crypto_referral_attributions
  (referred_user_id, referrer_user_id, referral_code)
values (
  '30000000-0000-4000-8000-000000000683',
  '30000000-0000-4000-8000-000000000684',
  'MININGREF684'
), (
  '30000000-0000-4000-8000-000000000686',
  '30000000-0000-4000-8000-000000000685',
  'MININGREF685'
);

insert into public.crypto_mining_contracts (
  id, provider_name, title, description, mining_asset, network,
  facility_country, facility_location, electricity_source, hardware_details,
  hashrate_unit, min_units, max_units, price_per_unit_usd, contract_months,
  maintenance_fee_note, payout_terms, provider_terms_url, risk_disclosure
) values (
  '40000000-0000-4000-8000-000000000681',
  'Test Provider', 'Test Mining Contract', 'Test-only mining contract used for commission allocation tests.',
  'BTC', 'Bitcoin', 'Rwanda', 'Test facility', 'Test electricity source',
  'Test hardware details', 'TH/s', 1, 10, 100, 1,
  'Test maintenance fee', 'Test payout terms for database regression tests.',
  'https://example.invalid/provider-terms',
  'Test-only risk disclosure; no actual mining or payment is performed.'
);

insert into public.crypto_mining_purchase_requests (
  id, contract_id, user_id, requested_units, quoted_amount_usd,
  contract_title_snapshot, provider_snapshot, hashrate_unit_snapshot,
  contract_months_snapshot, status, reviewed_by, reviewed_at,
  provider_contract_reference, activated_at
) values
 (
  '40000000-0000-4000-8000-000000000682',
  '40000000-0000-4000-8000-000000000681',
  '30000000-0000-4000-8000-000000000682',
  1, 100, 'Test Mining Contract', 'Test Provider', 'TH/s', 1,
  'active', '30000000-0000-4000-8000-000000000681', now(),
  'TEST-CONTRACT-NO-REF', now()
 ),
 (
  '40000000-0000-4000-8000-000000000683',
  '40000000-0000-4000-8000-000000000681',
  '30000000-0000-4000-8000-000000000683',
  1, 100, 'Test Mining Contract', 'Test Provider', 'TH/s', 1,
  'active', '30000000-0000-4000-8000-000000000681', now(),
  'TEST-CONTRACT-WITH-REF', now()
 ),
 (
  '40000000-0000-4000-8000-000000000686',
  '40000000-0000-4000-8000-000000000681',
  '30000000-0000-4000-8000-000000000686',
  1, 100, 'Test Mining Contract', 'Test Provider', 'TH/s', 1,
  'active', '30000000-0000-4000-8000-000000000681', now(),
  'TEST-CONTRACT-INACTIVE-REF', now()
 );

insert into public.crypto_mining_contract_payments (
  purchase_request_id, user_id, amount_usd, method, payer_momo_number,
  transaction_reference, status, reviewed_by, reviewed_at
) values
 (
  '40000000-0000-4000-8000-000000000682',
  '30000000-0000-4000-8000-000000000682',
  100, 'momo', '0780000001', 'TEST-PAYMENT-NO-REF', 'verified',
  '30000000-0000-4000-8000-000000000681', now()
 ),
 (
  '40000000-0000-4000-8000-000000000683',
  '30000000-0000-4000-8000-000000000683',
  100, 'momo', '0780000002', 'TEST-PAYMENT-WITH-REF', 'verified',
  '30000000-0000-4000-8000-000000000681', now()
 ),
 (
  '40000000-0000-4000-8000-000000000686',
  '30000000-0000-4000-8000-000000000686',
  100, 'momo', '0780000003', 'TEST-PAYMENT-INACTIVE-REF', 'verified',
  '30000000-0000-4000-8000-000000000681', now()
 );

insert into public.crypto_mining_profit_settlements (
  purchase_request_id, member_user_id, provider_payout_reference,
  gross_profit_usd, verified_costs_usd, owner_commission_usd,
  member_profit_usd, evidence_url, verified_by
) values
 (
  '40000000-0000-4000-8000-000000000682',
  '30000000-0000-4000-8000-000000000682',
  'TEST-PAYOUT-NO-REF-681', 125, 25, 20, 80,
  'https://example.invalid/no-ref-evidence',
  '30000000-0000-4000-8000-000000000681'
 ),
 (
  '40000000-0000-4000-8000-000000000683',
  '30000000-0000-4000-8000-000000000683',
  'TEST-PAYOUT-WITH-REF-681', 125, 25, 15, 80,
  'https://example.invalid/with-ref-evidence',
  '30000000-0000-4000-8000-000000000681'
 ),
 (
  '40000000-0000-4000-8000-000000000686',
  '30000000-0000-4000-8000-000000000686',
  'TEST-PAYOUT-INACTIVE-REF-685', 125, 25, 20, 80,
  'https://example.invalid/inactive-ref-evidence',
  '30000000-0000-4000-8000-000000000681'
 );

select is(
  (select commission_amount from public.owner_commission_ledger
   where source_table = 'crypto_mining_profit_settlements'
     and source_id = (select id from public.crypto_mining_profit_settlements
                      where provider_payout_reference = 'TEST-PAYOUT-NO-REF-681')),
  20::numeric,
  'no-referrer settlement records exactly 20% owner commission on $100 net profit'
);
select is(
  (select count(*)::integer from public.crypto_referral_commissions
   where source_provider = 'crypto_harvest_hub_settlement'
     and provider_event_id = 'TEST-PAYOUT-NO-REF-681'),
  0,
  'no-referrer settlement creates no referral commission'
);
select is(
  (select member_profit_usd from public.crypto_mining_profit_settlements
   where provider_payout_reference = 'TEST-PAYOUT-NO-REF-681'),
  80::numeric,
  'no-referrer settlement allocates exactly 80% to the member'
);
select is(
  (select commission_amount from public.owner_commission_ledger
   where source_table = 'crypto_mining_profit_settlements'
     and source_id = (select id from public.crypto_mining_profit_settlements
                      where provider_payout_reference = 'TEST-PAYOUT-WITH-REF-681')),
  15::numeric,
  'eligible-referrer settlement records exactly 15% owner commission on $100 net profit'
);
select is(
  (select commission_amount from public.crypto_referral_commissions
   where source_provider = 'crypto_harvest_hub_settlement'
     and provider_event_id = 'TEST-PAYOUT-WITH-REF-681'),
  5::numeric,
  'eligible-referrer settlement records exactly 5% referral commission'
);
select is(
  (select member_profit_usd from public.crypto_mining_profit_settlements
   where provider_payout_reference = 'TEST-PAYOUT-WITH-REF-681'),
  80::numeric,
  'eligible-referrer settlement allocates exactly 80% to the member'
);
select is(
  (select count(*)::integer from public.owner_commission_ledger
   where source_table = 'crypto_mining_profit_settlements'
     and source_id in (
       select id from public.crypto_mining_profit_settlements
       where provider_payout_reference in ('TEST-PAYOUT-NO-REF-681','TEST-PAYOUT-WITH-REF-681')
     )),
  2,
  'both settlement events create exactly one owner commission ledger row'
);
select is(
  (select count(*)::integer from public.crypto_referral_commissions
   where source_provider = 'crypto_harvest_hub_settlement'
     and provider_event_id in ('TEST-PAYOUT-NO-REF-681','TEST-PAYOUT-WITH-REF-681')),
  1,
  'only the eligible-referrer settlement creates one referral commission ledger row'
);

select is(
  (select commission_amount from public.owner_commission_ledger
   where source_table = 'crypto_mining_profit_settlements'
     and source_id = (select id from public.crypto_mining_profit_settlements
                      where provider_payout_reference = 'TEST-PAYOUT-INACTIVE-REF-685')),
  20::numeric,
  'inactive referrer falls back to exactly 20% owner commission'
);
select is(
  (select count(*)::integer from public.crypto_referral_commissions
   where source_provider = 'crypto_harvest_hub_settlement'
     and provider_event_id = 'TEST-PAYOUT-INACTIVE-REF-685'),
  0,
  'inactive referrer receives no referral commission'
);
select is(
  (select member_profit_usd from public.crypto_mining_profit_settlements
   where provider_payout_reference = 'TEST-PAYOUT-INACTIVE-REF-685'),
  80::numeric,
  'member with inactive referrer still receives 80% of verified net profit'
);
select is(
  (select count(*)::integer from public.owner_commission_ledger
   where source_table = 'crypto_mining_profit_settlements'
     and source_id = (select id from public.crypto_mining_profit_settlements
                      where provider_payout_reference = 'TEST-PAYOUT-INACTIVE-REF-685')),
  1,
  'inactive-referrer settlement creates exactly one owner commission row'
);


-- Provider payout references are globally unique. A replay with altered values
-- must fail before the settlement trigger can create another commission.
select throws_ok(
  $replay$
    insert into public.crypto_mining_profit_settlements (
      purchase_request_id, member_user_id, provider_payout_reference,
      gross_profit_usd, verified_costs_usd, owner_commission_usd,
      member_profit_usd, evidence_url, verified_by
    ) values (
      '40000000-0000-4000-8000-000000000682',
      '30000000-0000-4000-8000-000000000682',
      'TEST-PAYOUT-NO-REF-681', 225, 25, 40, 160,
      'https://example.invalid/conflicting-replay-evidence',
      '30000000-0000-4000-8000-000000000681'
    )
  $replay$,
  '23505',
  'duplicate key value violates unique constraint "crypto_mining_profit_settlements_provider_reference_key"',
  'conflicting replay of a provider payout reference is rejected'
);
select is(
  (select count(*)::integer from public.owner_commission_ledger
   where source_table = 'crypto_mining_profit_settlements'
     and source_id = (select id from public.crypto_mining_profit_settlements
                      where provider_payout_reference = 'TEST-PAYOUT-NO-REF-681')),
  1,
  'conflicting provider payout replay cannot create a second owner commission'
);

select * from finish();
rollback;
