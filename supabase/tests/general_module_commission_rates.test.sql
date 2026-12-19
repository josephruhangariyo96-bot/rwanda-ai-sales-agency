begin;

select plan(6);

select is(
  (select count(*)::integer from public.module_owner_commission_rules),
  5,
  'exactly five general module commission rules are configured'
);

select is(
  (select count(*)::integer
   from public.module_owner_commission_rules
   where module_key in (
     'business_hub',
     'ai_world_studio',
     'jobs_careers',
     'automation_studio',
     'agency_services'
   )
   and commission_rate_bps = 2000),
  5,
  'all general member-earning modules use the approved 20% rate'
);

select is(
  (select count(*)::integer
   from public.module_owner_commission_rules
   where commission_rate_bps <> 2000),
  0,
  'no general module remains at a different rate'
);

select ok(
  position('module_owner_commission_rules' in
    pg_get_functiondef('public.capture_module_verified_owner_commission()'::regprocedure)) > 0,
  'verified revenue capture reads the explicit per-module commission rule'
);

select ok(
  position('eligible_net_amount' in
    pg_get_functiondef('public.capture_module_verified_owner_commission()'::regprocedure)) > 0,
  'commission is calculated from eligible net revenue, not gross receipts'
);

select ok(
  not exists (
    select 1 from pg_trigger
    where tgrelid = 'public.payment_requests'::regclass
      and not tgisinternal
      and tgname ilike '%commission%'
  ),
  'membership payment requests have no commission trigger'
);

select * from finish();
rollback;
