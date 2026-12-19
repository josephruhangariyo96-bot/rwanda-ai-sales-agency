-- Protect the public employer registration endpoint from candidate-email probing.
-- The IP digest is derived server-side from Vercel's trusted x-real-ip header.

create table if not exists public.jobs_employer_registration_attempts (
  ip_hash text primary key check (ip_hash ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz not null default now(),
  attempt_count integer not null default 0 check (attempt_count >= 0),
  updated_at timestamptz not null default now()
);

alter table public.jobs_employer_registration_attempts enable row level security;
revoke all on public.jobs_employer_registration_attempts from public, anon, authenticated;
grant all on public.jobs_employer_registration_attempts to service_role;

create or replace function public.consume_jobs_employer_registration_attempt(p_ip_hash text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_count integer;
begin
  if p_ip_hash is null or p_ip_hash !~ '^[0-9a-f]{64}$' then
    return false;
  end if;

  insert into public.jobs_employer_registration_attempts as attempts (
    ip_hash, window_started_at, attempt_count, updated_at
  )
  values (p_ip_hash, now(), 1, now())
  on conflict (ip_hash) do update
    set window_started_at = case
          when attempts.window_started_at < now() - interval '10 minutes' then now()
          else attempts.window_started_at
        end,
        attempt_count = case
          when attempts.window_started_at < now() - interval '10 minutes' then 1
          else attempts.attempt_count + 1
        end,
        updated_at = now()
  returning attempt_count into v_count;

  return v_count <= 5;
end;
$function$;

revoke all on function public.consume_jobs_employer_registration_attempt(text) from public, anon, authenticated;
grant execute on function public.consume_jobs_employer_registration_attempt(text) to service_role;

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
  -- Consume an attempt before checking whether the candidate exists.
  if not public.consume_jobs_employer_registration_attempt(p_ip_hash) then
    return jsonb_build_object('ok',false,'error','rate_limited');
  end if;

  if jsonb_typeof(p_payload) <> 'object'
    or length(btrim(coalesce(p_payload->>'employer_name',''))) not between 2 and 100
    or length(btrim(coalesce(p_payload->>'candidate_name',''))) not between 2 and 120
    or length(btrim(coalesce(p_payload->>'employer_email',''))) > 255
    or (p_payload->>'employer_email') !~* '^[^[:space:]@]+@[^[:space:]@]+\\.[^[:space:]@]+$'
    or length(btrim(coalesce(p_payload->>'candidate_email',''))) > 255
    or (p_payload->>'candidate_email') !~* '^[^[:space:]@]+@[^[:space:]@]+\\.[^[:space:]@]+$'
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
    -- Do not disclose whether a candidate email is registered.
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
