-- Regression coverage for the admin personal-mining ledger access path.
-- The server functions authenticate the caller, assert the admin role, and use
-- the caller's authenticated client. These RLS policies are the database boundary.
begin;
select plan(10);

select ok(
  (select relrowsecurity from pg_class where oid = 'public.owner_mining_devices'::regclass),
  'owner mining devices keep RLS enabled'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.owner_mining_payouts'::regclass),
  'owner mining payouts keep RLS enabled'
);
select ok(
  has_table_privilege('authenticated', 'public.owner_mining_devices', 'SELECT,INSERT,UPDATE'),
  'authenticated role has only the table operations needed by the admin server workflow'
);
select ok(
  not has_table_privilege('anon', 'public.owner_mining_devices', 'SELECT,INSERT,UPDATE,DELETE'),
  'anonymous role cannot access owner mining devices'
);
select ok(
  exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'owner_mining_devices'
      and policyname = 'owner_mining_devices_admin_owner_access'
      and cmd = 'ALL'
      and roles = array['authenticated']::name[]
      and qual ilike '%owner_user_id%'
      and qual ilike '%user_roles%'
      and qual ilike '%admin%'
  ),
  'device policy restricts rows to the signed-in admin owner'
);
select ok(
  exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'owner_mining_devices'
      and policyname = 'owner_mining_devices_admin_owner_access'
      and with_check ilike '%created_by%'
  ),
  'device inserts must be attributed to the signed-in admin'
);
select ok(
  has_table_privilege('authenticated', 'public.owner_mining_payouts', 'SELECT,INSERT,UPDATE'),
  'authenticated role has the table operations needed for owner payout evidence'
);
select ok(
  not has_table_privilege('anon', 'public.owner_mining_payouts', 'SELECT,INSERT,UPDATE,DELETE'),
  'anonymous role cannot access owner mining payouts'
);
select ok(
  exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'owner_mining_payouts'
      and policyname = 'owner_mining_payouts_admin_owner_access'
      and cmd = 'ALL'
      and roles = array['authenticated']::name[]
      and qual ilike '%owner_user_id%'
      and qual ilike '%user_roles%'
      and qual ilike '%admin%'
  ),
  'payout policy restricts rows to the signed-in admin owner'
);
select ok(
  exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'owner_mining_payouts'
      and policyname = 'owner_mining_payouts_admin_owner_access'
      and with_check ilike '%owner_user_id%'
      and with_check ilike '%auth.uid%'
      and with_check ilike '%user_roles%'
  ),
  'payout inserts and updates are restricted to the signed-in admin owner'
);

select * from finish();
rollback;
