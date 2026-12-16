begin;

select plan(8);

select has_table('public', 'owner_commission_settings', 'owner commission settings table exists');
select has_table('public', 'owner_commission_ledger', 'owner commission ledger table exists');
select ok(
  exists (
    select 1 from pg_constraint
    where conrelid = 'public.owner_commission_settings'::regclass
      and pg_get_constraintdef(oid) ilike '%commission_rate_bps = 2000%'
  ),
  'owner commission rate is fixed at exactly 20 percent'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.owner_commission_ledger'::regclass),
  'owner commission ledger has RLS enabled'
);
select ok(
  exists (
    select 1
    from pg_constraint
    where conrelid = 'public.owner_commission_ledger'::regclass
      and contype = 'u'
      and pg_get_constraintdef(oid) ilike '%owner_user_id, source_table, source_id%'
  ),
  'owner commission source event key is unique'
);
select has_trigger(
  'public',
  'marketplace_platform_revenue',
  'marketplace_platform_revenue_owner_commission',
  'verified marketplace revenue accrues owner commission'
);
select ok(
  not has_function_privilege(
    'authenticated',
    'public.record_owner_commission_event(text,text,uuid,uuid,numeric,numeric,text,jsonb)',
    'EXECUTE'
  ),
  'authenticated users cannot record commission events'
);
select ok(
  has_function_privilege(
    'service_role',
    'public.record_owner_commission_event(text,text,uuid,uuid,numeric,numeric,text,jsonb)',
    'EXECUTE'
  ),
  'service role can record trusted commission events'
);

select * from finish();
rollback;
