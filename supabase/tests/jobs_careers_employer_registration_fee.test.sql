begin;

select plan(11);

select ok(
  to_regclass('public.jobs_employer_registrations') is not null,
  'employer registration records are stored separately from free candidate applications'
);
select ok(
  (select price_usd = 1.00 and billing = 'one_time' and active
   from public.pricing_plans where slug = 'jobs_employer_registration'),
  'employer registration payment plan is exactly one USD and one-time'
);
select ok(
  (select relrowsecurity from pg_class where oid='public.jobs_employer_registrations'::regclass),
  'employer registration records have row level security enabled'
);
select ok(
  not has_table_privilege('anon','public.jobs_employer_registrations','SELECT')
  and not has_table_privilege('anon','public.jobs_employer_registrations','INSERT')
  and not has_table_privilege('authenticated','public.jobs_employer_registrations','INSERT'),
  'public clients cannot directly read or mutate employer registrations'
);
select ok(
  to_regprocedure('public.create_jobs_employer_registration(jsonb,text)') is not null
  and to_regprocedure('public.lookup_jobs_employer_registration(text,text,text)') is not null
  and to_regprocedure('public.submit_jobs_employer_job_details(text,text,jsonb,text)') is not null
  and to_regprocedure('public.lookup_jobs_employer_registration(text,text)') is null
  and to_regprocedure('public.submit_jobs_employer_job_details(text,text,jsonb)') is null,
  'employer registration, lookup and gated job submission RPCs exist'
);
select ok(
  has_function_privilege('service_role','public.create_jobs_employer_registration(jsonb,text)','EXECUTE')
  and not has_function_privilege('anon','public.create_jobs_employer_registration(jsonb,text)','EXECUTE')
  and has_function_privilege('service_role','public.lookup_jobs_employer_registration(text,text,text)','EXECUTE')
  and has_function_privilege('service_role','public.submit_jobs_employer_job_details(text,text,jsonb,text)','EXECUTE')
  and not has_function_privilege('anon','public.lookup_jobs_employer_registration(text,text,text)','EXECUTE')
  and not has_function_privilege('anon','public.submit_jobs_employer_job_details(text,text,jsonb,text)','EXECUTE'),
  'only the trusted service role can execute employer registration and portal RPCs'
);
select ok(
  position('public.leads' in pg_get_functiondef('public.create_jobs_employer_registration(jsonb,text)'::regprocedure)) > 0
  and position('jobs-careers' in pg_get_functiondef('public.create_jobs_employer_registration(jsonb,text)'::regprocedure)) > 0,
  'employer must identify a candidate with an existing free Jobs & Careers application'
);
select ok(
  position('v_payment.status <> ''verified''' in pg_get_functiondef('public.submit_jobs_employer_job_details(text,text,jsonb,text)'::regprocedure)) > 0,
  'job details cannot be submitted until the linked payment is verified'
);
select ok(
  position('job_submitted_at is not null' in lower(pg_get_functiondef('public.submit_jobs_employer_job_details(text,text,jsonb,text)'::regprocedure))) > 0
  and position('already_submitted' in pg_get_functiondef('public.submit_jobs_employer_job_details(text,text,jsonb,text)'::regprocedure)) > 0,
  'the same one-time registration cannot submit job details twice'
);

select ok(
  to_regclass('public.jobs_employer_registration_attempts') is not null
  and (select relrowsecurity from pg_class where oid='public.jobs_employer_registration_attempts'::regclass),
  'employer candidate lookup attempts are stored in a protected rate-limit table'
);
select ok(
  position('consume_jobs_employer_registration_attempt' in pg_get_functiondef('public.create_jobs_employer_registration(jsonb,text)'::regprocedure)) > 0
  and position('rate_limited' in pg_get_functiondef('public.create_jobs_employer_registration(jsonb,text)'::regprocedure)) > 0
  and position('consume_jobs_employer_registration_attempt' in pg_get_functiondef('public.lookup_jobs_employer_registration(text,text,text)'::regprocedure)) > 0
  and position('consume_jobs_employer_registration_attempt' in pg_get_functiondef('public.submit_jobs_employer_job_details(text,text,jsonb,text)'::regprocedure)) > 0
  and position('rate_limited' in pg_get_functiondef('public.lookup_jobs_employer_registration(text,text,text)'::regprocedure)) > 0
  and position('rate_limited' in pg_get_functiondef('public.submit_jobs_employer_job_details(text,text,jsonb,text)'::regprocedure)) > 0,
  'candidate lookup is rate limited before lookup and does not return candidate-existence details'
);

select * from finish();
rollback;
