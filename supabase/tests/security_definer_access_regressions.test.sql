-- Regression checks for SECURITY DEFINER RPC access in the exposed public schema.
-- These tests do not change grants or production data.
begin;
select plan(5);

select diag(
  'Admin SECURITY DEFINER RPCs executable by anon: ' || coalesce((
    select string_agg(p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')', ', ')
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prosecdef
      and (left(p.proname, 6) = 'admin_' or left(p.proname, 13) = 'wallet_admin_')
      and has_function_privilege('anon', p.oid, 'EXECUTE')
  ), 'none')
);

select ok(
  not exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prosecdef
      and (left(p.proname, 6) = 'admin_' or left(p.proname, 13) = 'wallet_admin_')
      and has_function_privilege('authenticated', p.oid, 'EXECUTE')
      and (
        pg_get_functiondef(p.oid) !~* 'auth[.]uid[[:space:]]*[(][[:space:]]*[)]'
        or pg_get_functiondef(p.oid) !~* '(has_role|user_roles)'
      )
  ),
  'Every authenticated SECURITY DEFINER admin RPC checks the caller identity and admin role'
);

select ok(
  not exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prosecdef
      and (left(p.proname, 6) = 'admin_' or left(p.proname, 13) = 'wallet_admin_')
      and has_function_privilege('anon', p.oid, 'EXECUTE')
  ),
  'Anonymous callers cannot execute SECURITY DEFINER admin RPCs'
);

select ok(
  not exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) acl
    where n.nspname = 'public'
      and p.prosecdef
      and (left(p.proname, 6) = 'admin_' or left(p.proname, 13) = 'wallet_admin_')
      and acl.grantee = 0
      and acl.privilege_type = 'EXECUTE'
  ),
  'PUBLIC has no direct EXECUTE grant on SECURITY DEFINER admin RPCs'
);

select ok(
  not exists (
    select 1
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind = 'r'
      and c.relname in (
        'crypto_device_pairing_challenges',
        'crypto_device_pairing_rate_limits',
        'direct_message_lookup_attempts',
        'jobs_employer_registration_attempts',
        'marketplace_payment_access_attempts',
        'marketplace_quote_access_attempts',
        'wallet_member_lookup_limits'
      )
      and (
        has_table_privilege('anon', c.oid, 'SELECT')
        or has_table_privilege('anon', c.oid, 'INSERT')
        or has_table_privilege('anon', c.oid, 'UPDATE')
        or has_table_privilege('anon', c.oid, 'DELETE')
        or has_table_privilege('authenticated', c.oid, 'SELECT')
        or has_table_privilege('authenticated', c.oid, 'INSERT')
        or has_table_privilege('authenticated', c.oid, 'UPDATE')
        or has_table_privilege('authenticated', c.oid, 'DELETE')
      )
  ),
  'Internal rate-limit and lookup tables remain inaccessible to anon and authenticated roles'
);

select ok(
  to_regprocedure('public.admin_review_crypto_reward_claim(uuid,uuid,text,numeric,text,text)') is not null
  and not has_function_privilege(
    'anon',
    'public.admin_review_crypto_reward_claim(uuid,uuid,text,numeric,text,text)',
    'EXECUTE'
  )
  and not has_function_privilege(
    'authenticated',
    'public.admin_review_crypto_reward_claim(uuid,uuid,text,numeric,text,text)',
    'EXECUTE'
  )
  and has_function_privilege(
    'service_role',
    'public.admin_review_crypto_reward_claim(uuid,uuid,text,numeric,text,text)',
    'EXECUTE'
  )
  and pg_get_functiondef(
    'public.admin_review_crypto_reward_claim(uuid,uuid,text,numeric,text,text)'::regprocedure
  ) ~* 'auth[.]role[[:space:]]*[(][[:space:]]*[)][[:space:]]+is[[:space:]]+distinct[[:space:]]+from[[:space:]]+''service_role'''
  ,
  'Crypto reward claim review remains service-role-only with an explicit server-role guard'
);

select * from finish();
rollback;
