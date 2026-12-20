begin;

select plan(5);

select ok(
  to_regprocedure('public.create_jobs_employer_registration(jsonb,text)') is not null,
  'Jobs employer registration RPC exists'
);

select ok(
  not has_function_privilege('anon','public.create_jobs_employer_registration(jsonb,text)','EXECUTE'),
  'anonymous callers cannot execute employer registration RPC directly'
);

select ok(
  not has_function_privilege('authenticated','public.create_jobs_employer_registration(jsonb,text)','EXECUTE'),
  'authenticated callers cannot execute employer registration RPC directly'
);

select ok(
  not exists (
    select 1
    from pg_proc p
    cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) acl
    where p.oid = to_regprocedure('public.create_jobs_employer_registration(jsonb,text)')
      and acl.grantee = 0
      and acl.privilege_type = 'EXECUTE'
  ),
  'PUBLIC has no direct execute privilege on employer registration RPC'
);

select ok(
  has_function_privilege('service_role','public.create_jobs_employer_registration(jsonb,text)','EXECUTE'),
  'trusted server service_role can execute employer registration RPC'
);

select * from finish();
rollback;
