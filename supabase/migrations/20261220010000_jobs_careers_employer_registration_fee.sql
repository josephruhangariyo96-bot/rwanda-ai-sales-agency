-- Jobs & Careers: one-time employer registration fee after candidate selection.
-- Candidate applications remain free. The $1 fee is not a salary commission or member revenue.

insert into public.pricing_plans (slug, price_usd, billing, sort_order, active)
values ('jobs_employer_registration', 1.00, 'one_time', 90, true)
on conflict (slug) do update
set price_usd = 1.00, billing = 'one_time', active = true, updated_at = now();

create table if not exists public.jobs_employer_registrations (
  id uuid primary key default gen_random_uuid(),
  payment_reference text not null unique
    references public.payment_requests(reference) on delete restrict,
  employer_name text not null check (length(btrim(employer_name)) between 2 and 100),
  employer_email text not null check (length(employer_email) between 5 and 255),
  employer_phone text,
  company_name text,
  candidate_name text not null check (length(btrim(candidate_name)) between 2 and 120),
  candidate_email text not null check (length(candidate_email) between 5 and 255),
  candidate_phone text,
  job_title text,
  job_location text,
  employment_type text,
  job_description text,
  job_requirements text,
  salary_range text,
  application_deadline date,
  application_instructions text,
  registration_status text not null default 'awaiting_payment'
    check (registration_status in ('awaiting_payment','payment_submitted','ready_for_details','submitted')),
  job_submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint jobs_employer_registration_details_check check (
    registration_status <> 'submitted'
    or (
      job_title is not null and length(btrim(job_title)) between 3 and 160
      and job_location is not null and length(btrim(job_location)) between 2 and 160
      and employment_type in ('full_time','part_time','contract','temporary','internship')
      and job_description is not null and length(btrim(job_description)) between 30 and 5000
      and job_requirements is not null and length(btrim(job_requirements)) between 10 and 3000
      and job_submitted_at is not null
    )
  )
);

create index if not exists jobs_employer_registrations_email_created_idx
  on public.jobs_employer_registrations (employer_email, created_at desc);

alter table public.jobs_employer_registrations enable row level security;
drop policy if exists jobs_employer_registrations_admin_read
  on public.jobs_employer_registrations;
create policy jobs_employer_registrations_admin_read
  on public.jobs_employer_registrations
  for select to authenticated
  using (public.has_role((select auth.uid()), 'admin'::public.app_role));

revoke all on public.jobs_employer_registrations from public, anon, authenticated;
grant select on public.jobs_employer_registrations to authenticated;
grant all on public.jobs_employer_registrations to service_role;

comment on table public.jobs_employer_registrations is
  'Employer-only Jobs & Careers registration. Candidate applications remain free. Job details are accepted only after the linked one-time USD 1 payment is manually verified.';

create or replace function public.create_jobs_employer_registration(
  p_payload jsonb,
  p_ip_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_payment jsonb;
  v_reference text;
  v_method text;
  v_email text;
begin
  if jsonb_typeof(p_payload) <> 'object'
    or length(btrim(coalesce(p_payload->>'employer_name',''))) not between 2 and 100
    or length(btrim(coalesce(p_payload->>'candidate_name',''))) not between 2 and 120
    or length(btrim(coalesce(p_payload->>'employer_email',''))) > 255
    or (p_payload->>'employer_email') !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    or length(btrim(coalesce(p_payload->>'candidate_email',''))) > 255
    or (p_payload->>'candidate_email') !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    or coalesce(p_payload->>'consent','false') <> 'true'
    or coalesce(p_payload->>'website','') <> ''
    or coalesce(p_payload->>'method','momo') not in ('momo','crypto') then
    return jsonb_build_object('ok',false,'error','invalid_input');
  end if;

  if not exists (
    select 1
    from public.leads l
    where lower(l.email) = lower(btrim(p_payload->>'candidate_email'))
      and l.service = 'jobs-careers'
  ) then
    return jsonb_build_object('ok',false,'error','not_found');
  end if;

  v_email := lower(btrim(p_payload->>'employer_email'));
  v_method := coalesce(p_payload->>'method','momo');

  v_payment := public.create_payment_request(
    jsonb_build_object(
      'name', btrim(p_payload->>'employer_name'),
      'email', v_email,
      'phone', nullif(btrim(coalesce(p_payload->>'employer_phone','')),''),
      'plan', 'jobs_employer_registration',
      'method', v_method,
      'consent', true,
      'website', ''
    ),
    p_ip_hash
  );

  if coalesce((v_payment->>'ok')::boolean,false) is not true then
    return v_payment;
  end if;

  v_reference := v_payment->>'reference';
  insert into public.jobs_employer_registrations (
    payment_reference, employer_name, employer_email, employer_phone,
    company_name, candidate_name, candidate_email, candidate_phone
  )
  values (
    v_reference,
    btrim(p_payload->>'employer_name'),
    v_email,
    nullif(btrim(coalesce(p_payload->>'employer_phone','')),''),
    nullif(btrim(coalesce(p_payload->>'company_name','')),''),
    btrim(p_payload->>'candidate_name'),
    lower(btrim(p_payload->>'candidate_email')),
    nullif(btrim(coalesce(p_payload->>'candidate_phone','')),'')
  );

  return jsonb_build_object(
    'ok',true,
    'reference',v_reference,
    'amountUsd',1.00,
    'method',v_method
  );
exception when others then
  return jsonb_build_object('ok',false,'error','server');
end;
$function$;

create or replace function public.lookup_jobs_employer_registration(
  p_reference text,
  p_email text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_registration public.jobs_employer_registrations%rowtype;
  v_payment public.payment_requests%rowtype;
begin
  if p_reference is null or p_reference !~* '^RAS-[A-Z0-9]{6}$'
    or p_email is null or length(p_email) > 255
    or p_email !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    return jsonb_build_object('ok',false,'error','not_found');
  end if;

  select * into v_registration
  from public.jobs_employer_registrations r
  where r.payment_reference = upper(btrim(p_reference))
    and r.employer_email = lower(btrim(p_email));
  if not found then
    return jsonb_build_object('ok',false,'error','not_found');
  end if;

  select * into v_payment
  from public.payment_requests p
  where p.reference = v_registration.payment_reference
    and p.email = v_registration.employer_email;
  if not found then
    return jsonb_build_object('ok',false,'error','not_found');
  end if;

  if v_payment.status = 'verified' and v_registration.registration_status = 'awaiting_payment' then
    update public.jobs_employer_registrations
      set registration_status = 'ready_for_details', updated_at = now()
      where id = v_registration.id
      returning * into v_registration;
  elsif v_payment.status = 'submitted' and v_registration.registration_status = 'awaiting_payment' then
    update public.jobs_employer_registrations
      set registration_status = 'payment_submitted', updated_at = now()
      where id = v_registration.id
      returning * into v_registration;
  end if;

  return jsonb_build_object(
    'ok',true,
    'reference',v_registration.payment_reference,
    'payment_status',v_payment.status::text,
    'registration_status',v_registration.registration_status,
    'amount_usd',v_payment.amount_usd,
    'method',v_payment.method,
    'candidate_name',v_registration.candidate_name,
    'candidate_email',v_registration.candidate_email,
    'job_submitted_at',v_registration.job_submitted_at
  );
end;
$function$;

create or replace function public.submit_jobs_employer_job_details(
  p_reference text,
  p_email text,
  p_payload jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_registration public.jobs_employer_registrations%rowtype;
  v_payment public.payment_requests%rowtype;
  v_deadline date;
begin
  if p_reference is null or p_reference !~* '^RAS-[A-Z0-9]{6}$'
    or p_email is null or length(p_email) > 255
    or p_email !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    or jsonb_typeof(p_payload) <> 'object'
    or length(btrim(coalesce(p_payload->>'job_title',''))) not between 3 and 160
    or length(btrim(coalesce(p_payload->>'job_location',''))) not between 2 and 160
    or coalesce(p_payload->>'employment_type','') not in ('full_time','part_time','contract','temporary','internship')
    or length(btrim(coalesce(p_payload->>'job_description',''))) not between 30 and 5000
    or length(btrim(coalesce(p_payload->>'job_requirements',''))) not between 10 and 3000
    or length(coalesce(p_payload->>'salary_range','')) > 120
    or length(coalesce(p_payload->>'application_instructions','')) > 2000 then
    return jsonb_build_object('ok',false,'error','invalid_input');
  end if;

  if nullif(p_payload->>'application_deadline','') is not null then
    begin
      v_deadline := (p_payload->>'application_deadline')::date;
    exception when others then
      return jsonb_build_object('ok',false,'error','invalid_input');
    end;
    if v_deadline < current_date then
      return jsonb_build_object('ok',false,'error','invalid_input');
    end if;
  end if;

  select * into v_registration
  from public.jobs_employer_registrations r
  where r.payment_reference = upper(btrim(p_reference))
    and r.employer_email = lower(btrim(p_email))
  for update;
  if not found then
    return jsonb_build_object('ok',false,'error','not_found');
  end if;

  select * into v_payment
  from public.payment_requests p
  where p.reference = v_registration.payment_reference
    and p.email = v_registration.employer_email;
  if not found or v_payment.status <> 'verified' then
    return jsonb_build_object('ok',false,'error','payment_required');
  end if;

  if v_registration.job_submitted_at is not null then
    return jsonb_build_object('ok',false,'error','already_submitted');
  end if;

  update public.jobs_employer_registrations
  set job_title = btrim(p_payload->>'job_title'),
      job_location = btrim(p_payload->>'job_location'),
      employment_type = p_payload->>'employment_type',
      job_description = btrim(p_payload->>'job_description'),
      job_requirements = btrim(p_payload->>'job_requirements'),
      salary_range = nullif(btrim(coalesce(p_payload->>'salary_range','')),''),
      application_deadline = v_deadline,
      application_instructions = nullif(btrim(coalesce(p_payload->>'application_instructions','')),''),
      registration_status = 'submitted',
      job_submitted_at = now(),
      updated_at = now()
  where id = v_registration.id;

  return jsonb_build_object('ok',true,'status','submitted');
end;
$function$;

revoke all on function public.create_jobs_employer_registration(jsonb,text) from public, anon, authenticated;
revoke all on function public.lookup_jobs_employer_registration(text,text) from public, anon, authenticated;
revoke all on function public.submit_jobs_employer_job_details(text,text,jsonb) from public, anon, authenticated;
grant execute on function public.create_jobs_employer_registration(jsonb,text) to anon, authenticated;
grant execute on function public.lookup_jobs_employer_registration(text,text) to anon, authenticated;
grant execute on function public.submit_jobs_employer_job_details(text,text,jsonb) to anon, authenticated;

comment on function public.create_jobs_employer_registration(jsonb,text) is
  'Creates a one-time USD 1 employer registration payment request after a candidate is selected; no job details or member commission are created.';
comment on function public.submit_jobs_employer_job_details(text,text,jsonb) is
  'Accepts employer job details exactly once and only after the linked USD 1 payment request is manually verified.';
