-- Rate-limit all employer portal actions using the trusted server-derived IP digest.
-- The existing consume function enforces 5 attempts per 10-minute window.
-- Keep the IP digest server-side: the public browser never supplies it directly.

drop function if exists public.lookup_jobs_employer_registration(text, text);
drop function if exists public.submit_jobs_employer_job_details(text, text, jsonb);

create or replace function public.lookup_jobs_employer_registration(
  p_reference text,
  p_email text,
  p_ip_hash text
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
  if not public.consume_jobs_employer_registration_attempt(p_ip_hash) then
    return jsonb_build_object('ok',false,'error','rate_limited');
  end if;

  if p_reference is null or p_reference !~* '^RAS-[A-Z0-9]{6}$'
    or p_email is null or length(p_email) > 255
    or p_email !~* '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then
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
  p_payload jsonb,
  p_ip_hash text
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
  if not public.consume_jobs_employer_registration_attempt(p_ip_hash) then
    return jsonb_build_object('ok',false,'error','rate_limited');
  end if;

  if p_reference is null or p_reference !~* '^RAS-[A-Z0-9]{6}$'
    or p_email is null or length(p_email) > 255
    or p_email !~* '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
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

revoke all on function public.lookup_jobs_employer_registration(text, text, text) from public, anon, authenticated;
revoke all on function public.submit_jobs_employer_job_details(text, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.lookup_jobs_employer_registration(text, text, text) to service_role;
grant execute on function public.submit_jobs_employer_job_details(text, text, jsonb, text) to service_role;
