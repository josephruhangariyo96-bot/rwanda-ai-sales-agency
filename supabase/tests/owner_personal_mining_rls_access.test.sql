-- Regression coverage for the admin personal-mining ledger access path.
-- Payout status changes must go through the independent-review SECURITY DEFINER RPC.
begin;
select plan(12);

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
  'authenticated role has the table operations needed for owner device registration'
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
  has_table_privilege('authenticated', 'public.owner_mining_payouts', 'SELECT,INSERT')
  and not has_table_privilege('authenticated', 'public.owner_mining_payouts', 'UPDATE'),
  'authenticated admins can submit/read payout evidence but cannot directly change payout status'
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
  (select relrowsecurity from pg_class where oid = 'public.owner_mining_payout_reviews'::regclass),
  'payout review audit table keeps RLS enabled'
);
select ok(
  not has_table_privilege('authenticated', 'public.owner_mining_payout_reviews', 'SELECT,INSERT,UPDATE,DELETE')
  and not has_table_privilege('anon', 'public.owner_mining_payout_reviews', 'SELECT,INSERT,UPDATE,DELETE'),
  'clients cannot read or mutate the immutable payout review audit table directly'
);
select ok(
  has_function_privilege('authenticated', 'public.review_owner_mining_payout(uuid,text,text)', 'EXECUTE')
  and (select prosecdef from pg_proc where oid = 'public.review_owner_mining_payout(uuid,text,text)'::regprocedure),
  'authenticated callers use the scoped SECURITY DEFINER review RPC'
);

select * from finish();
rollback;
