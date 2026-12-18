-- Regression guards for paid monthly mining membership activation.
-- Run after the complete migration chain in a disposable Supabase database.
begin;
select plan(12);

select has_table('public','member_memberships',
  'monthly membership ledger exists');

select ok(
  exists (
    select 1 from pg_constraint
    where conrelid='public.member_memberships'::regclass
      and conname='member_memberships_payment_unique'
      and contype='u'
  ),
  'each verified payment can activate at most one membership'
);

select ok(
  (select relrowsecurity from pg_class
   where oid='public.member_memberships'::regclass),
  'membership ledger has row-level security enabled'
);

select ok(
  not has_table_privilege('anon','public.member_memberships','INSERT')
  and not has_table_privilege('authenticated','public.member_memberships','INSERT')
  and not has_table_privilege('anon','public.member_memberships','UPDATE')
  and not has_table_privilege('authenticated','public.member_memberships','UPDATE'),
  'members cannot directly create or alter membership records'
);

select has_trigger('public','payment_requests',
  'payment_request_activate_monthly_membership',
  'verified payment transition invokes membership activation');

select has_trigger('auth','users',
  'auth_user_attach_verified_membership',
  'verified monthly payments can attach when the member signs up later');

select ok(
  (select prosecdef from pg_proc
   where oid='private.attach_membership_from_verified_payment()'::regprocedure),
  'payment-trigger membership activation runs with definer privileges'
);

select ok(
  position('billing = ''monthly''' in
    pg_get_functiondef('private.attach_membership_from_verified_payment()'::regprocedure)) > 0,
  'only active monthly plans create mining memberships'
);

select ok(
  position('new.status <> ''verified''' in
    pg_get_functiondef('private.attach_membership_from_verified_payment()'::regprocedure)) > 0
  and position('old.status = ''verified''' in
    pg_get_functiondef('private.attach_membership_from_verified_payment()'::regprocedure)) > 0,
  'membership is attached only on the first transition to verified'
);

select ok(
  position('on conflict (payment_request_id) do nothing' in
    lower(pg_get_functiondef('private.attach_membership_from_verified_payment()'::regprocedure))) > 0,
  'payment retries cannot create duplicate membership periods'
);

select ok(
  position('interval ''30 days''' in
    pg_get_functiondef('private.attach_membership_from_verified_payment()'::regprocedure)) > 0,
  'each monthly payment grants a defined 30-day period'
);

select ok(
  position('pr.status = ''verified''' in
    pg_get_functiondef('private.attach_verified_membership_on_signup()'::regprocedure)) > 0
  and position('pr.user_id is null' in
    pg_get_functiondef('private.attach_verified_membership_on_signup()'::regprocedure)) > 0,
  'signup hook attaches previously verified and unlinked monthly payments'
);

select * from finish();
rollback;
