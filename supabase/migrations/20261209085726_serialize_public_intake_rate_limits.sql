-- Serialize per-IP public intake checks so concurrent submissions cannot
-- all observe a below-limit count and exceed the 5-per-10-minute cap.
-- p_ip_hash must be generated server-side using HMAC; it is not trusted from browsers.
-- These SECURITY DEFINER RPCs are callable only by the server's service_role client.

create or replace function public.create_payment_request(p_payload jsonb, p_ip_hash text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_plan public.pricing_plans%rowtype;
  v_settings public.site_settings%rowtype;
  v_ref text;
  v_count integer;
  v_method text;
  v_name text;
  v_email text;
  v_phone text;
begin
  v_name := btrim(coalesce(p_payload->>'name',''));
  v_email := lower(btrim(coalesce(p_payload->>'email','')));
  v_phone := nullif(btrim(coalesce(p_payload->>'phone','')),'');
  v_method := coalesce(p_payload->>'method','momo');

  if jsonb_typeof(p_payload) <> 'object'
    or length(v_name) < 2 or length(v_name) > 100
    or length(v_email) > 255
    or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    or (v_phone is not null and length(v_phone) > 40)
    or coalesce(p_payload->>'consent','false') <> 'true'
    or coalesce(p_payload->>'website','') <> ''
    or v_method not in ('momo','crypto')
    or length(coalesce(p_payload->>'plan','')) > 40 then
    return jsonb_build_object('ok',false,'error','invalid_input');
  end if;

  if p_ip_hash is null or length(p_ip_hash) <> 64 or p_ip_hash !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('ok',false,'error','server');
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_ip_hash, 0));
  select count(*) into v_count from public.payment_requests
    where ip_hash=p_ip_hash and created_at > now()-interval '10 minutes';
  if v_count >= 5 then return jsonb_build_object('ok',false,'error','rate_limited'); end if;

  select * into v_plan from public.pricing_plans where slug=p_payload->>'plan' and active=true;
  if not found then return jsonb_build_object('ok',false,'error','not_found'); end if;

  if v_method='crypto' then
    select * into v_settings from public.site_settings where id=1;
    if not coalesce(v_settings.crypto_enabled,false)
      or coalesce(v_settings.crypto_wallet_address,'') !~ '^T[1-9A-HJ-NP-Za-km-z]{33}$' then
      return jsonb_build_object('ok',false,'error','crypto_disabled');
    end if;
  end if;

  v_ref := 'RAS-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,6));
  insert into public.payment_requests(reference,name,email,phone,plan,amount_usd,ip_hash,method,crypto_network)
  values(v_ref,v_name,v_email,v_phone,v_plan.slug,v_plan.price_usd,p_ip_hash,v_method,
    case when v_method='crypto' then v_settings.crypto_network else null end);
  return jsonb_build_object('ok',true,'reference',v_ref,'amountUsd',v_plan.price_usd);
exception when others then
  return jsonb_build_object('ok',false,'error','server');
end
$function$;

create or replace function public.submit_lead(p_payload jsonb, p_ip_hash text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_count integer;
  v_name text;
  v_email text;
  v_message text;
  v_kind text;
  v_consent boolean;
begin
  v_name := btrim(coalesce(p_payload->>'name',''));
  v_email := lower(btrim(coalesce(p_payload->>'email','')));
  v_message := btrim(coalesce(p_payload->>'message',''));
  v_kind := coalesce(p_payload->>'kind','');
  v_consent := coalesce(p_payload->>'consent','false') = 'true';

  if jsonb_typeof(p_payload) <> 'object'
    or v_kind not in ('enquiry','brief')
    or length(v_name) < 2 or length(v_name) > 100
    or length(v_email) > 255
    or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    or length(v_message) < 10 or length(v_message) > 3000
    or coalesce(p_payload->>'language','en') not in ('en','fr','rw')
    or not v_consent
    or coalesce(p_payload->>'website','') <> ''
    or length(coalesce(p_payload->>'phone','')) > 40
    or length(coalesce(p_payload->>'company','')) > 120
    or length(coalesce(p_payload->>'country','')) > 80
    or length(coalesce(p_payload->>'service','')) > 60
    or length(coalesce(p_payload->>'budget','')) > 60
    or length(coalesce(p_payload->>'timeline','')) > 60 then
    return jsonb_build_object('ok',false,'error','invalid_input');
  end if;

  if p_ip_hash is null or length(p_ip_hash) <> 64 or p_ip_hash !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('ok',false,'error','server');
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_ip_hash, 0));
  select count(*) into v_count from public.leads
    where ip_hash=p_ip_hash and created_at > now()-interval '10 minutes';
  if v_count >= 5 then return jsonb_build_object('ok',false,'error','rate_limited'); end if;

  insert into public.leads(kind,name,email,phone,company,country,service,budget,timeline,message,language,consent,ip_hash)
  values (v_kind::public.lead_kind,v_name,v_email,
    nullif(left(btrim(coalesce(p_payload->>'phone','')),40),''),
    nullif(left(btrim(coalesce(p_payload->>'company','')),120),''),
    nullif(left(btrim(coalesce(p_payload->>'country','')),80),''),
    nullif(left(btrim(coalesce(p_payload->>'service','')),60),''),
    nullif(left(btrim(coalesce(p_payload->>'budget','')),60),''),
    nullif(left(btrim(coalesce(p_payload->>'timeline','')),60),''),
    v_message,coalesce(p_payload->>'language','en'),true,p_ip_hash);
  return jsonb_build_object('ok',true);
exception when others then
  return jsonb_build_object('ok',false,'error','server');
end
$function$;

-- SECURITY DEFINER functions are not public APIs. Remove PostgreSQL's default
-- PUBLIC execute privilege and any explicit client-role grants.
revoke all on function public.create_payment_request(jsonb, text) from public, anon, authenticated;
revoke all on function public.submit_lead(jsonb, text) from public, anon, authenticated;
grant execute on function public.create_payment_request(jsonb, text) to service_role;
grant execute on function public.submit_lead(jsonb, text) to service_role;
