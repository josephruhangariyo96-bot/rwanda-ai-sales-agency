
create table if not exists public.payment_access_attempts (
  attempt_key text not null,
  created_at timestamptz not null default now()
);
create index if not exists payment_access_attempts_key_time_idx
  on public.payment_access_attempts (attempt_key, created_at);
alter table public.payment_access_attempts enable row level security;
revoke all on public.payment_access_attempts from anon, authenticated;

create or replace function public.allow_payment_access_attempt(
  p_reference text, p_email text, p_action text
) returns boolean
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_key text;
  v_count integer;
begin
  v_key := md5(lower(btrim(coalesce(p_email,''))) || ':' ||
               upper(btrim(coalesce(p_reference,''))) || ':' ||
               coalesce(p_action,''));
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(v_key));
  delete from public.payment_access_attempts
   where created_at < now() - interval '24 hours';
  select count(*) into v_count
    from public.payment_access_attempts
   where attempt_key = v_key
     and created_at > now() - interval '10 minutes';
  if v_count >= 8 then return false; end if;
  insert into public.payment_access_attempts(attempt_key) values (v_key);
  return true;
end;
$function$;
revoke all on function public.allow_payment_access_attempt(text,text,text) from public, anon, authenticated;

create or replace function public.lookup_payment(p_reference text, p_email text)
returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare v_row public.payment_requests%rowtype;
begin
  if p_reference is null or p_reference !~* '^RAS-[A-Z0-9]{6}$'
    or p_email is null or length(p_email)>255
    or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    return jsonb_build_object('ok',false,'error','not_found');
  end if;
  if not public.allow_payment_access_attempt(p_reference,p_email,'lookup') then
    return jsonb_build_object('ok',false,'error','rate_limited');
  end if;
  select * into v_row from public.payment_requests
   where reference=upper(btrim(p_reference)) and email=lower(btrim(p_email));
  if not found then return jsonb_build_object('ok',false,'error','not_found'); end if;
  return jsonb_build_object('ok',true,'reference',v_row.reference,'plan',v_row.plan,
    'amountUsd',v_row.amount_usd,'status',v_row.status,'method',v_row.method);
end;
$function$;

create or replace function public.submit_crypto_proof(p_reference text, p_email text, p_tx_hash text)
returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare v_row public.payment_requests%rowtype; v_hash text;
begin
  v_hash := lower(btrim(coalesce(p_tx_hash,'')));
  if p_reference is null or p_reference !~* '^RAS-[A-Z0-9]{6}$'
    or p_email is null or length(p_email)>255
    or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    or v_hash !~ '^(0x)?[0-9a-f]{64}$' then
    return jsonb_build_object('ok',false,'error','not_found');
  end if;
  if not public.allow_payment_access_attempt(p_reference,p_email,'crypto_proof') then
    return jsonb_build_object('ok',false,'error','rate_limited');
  end if;
  select * into v_row from public.payment_requests
   where reference=upper(btrim(p_reference)) and email=lower(btrim(p_email))
     and method='crypto' for update;
  if not found then return jsonb_build_object('ok',false,'error','not_found'); end if;
  if v_row.status not in ('awaiting_payment','rejected') then
    return jsonb_build_object('ok',false,'error','invalid_state');
  end if;
  update public.payment_requests set crypto_tx_hash=v_hash,status='submitted',updated_at=now()
   where id=v_row.id;
  return jsonb_build_object('ok',true);
exception when unique_violation then return jsonb_build_object('ok',false,'error','invalid_state');
when others then return jsonb_build_object('ok',false,'error','server');
end;
$function$;

create or replace function public.submit_payment_proof(
  p_reference text, p_email text, p_payer_number text, p_transaction_id text
) returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare v_row public.payment_requests%rowtype; v_tx text; v_number text;
begin
  v_tx := btrim(coalesce(p_transaction_id,''));
  v_number := btrim(coalesce(p_payer_number,''));
  if p_reference is null or p_reference !~* '^RAS-[A-Z0-9]{6}$'
    or p_email is null or length(p_email)>255
    or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    or v_number !~ '^\+?[0-9 ]{9,16}$'
    or length(v_tx)<4 or length(v_tx)>40 or v_tx !~ '^[A-Za-z0-9.-]+$' then
    return jsonb_build_object('ok',false,'error','not_found');
  end if;
  if not public.allow_payment_access_attempt(p_reference,p_email,'momo_proof') then
    return jsonb_build_object('ok',false,'error','rate_limited');
  end if;
  select * into v_row from public.payment_requests
   where reference=upper(btrim(p_reference)) and email=lower(btrim(p_email))
     and method='momo' for update;
  if not found then return jsonb_build_object('ok',false,'error','not_found'); end if;
  if v_row.status not in ('awaiting_payment','rejected') then
    return jsonb_build_object('ok',false,'error','invalid_state');
  end if;
  update public.payment_requests
   set payer_momo_number=v_number,momo_transaction_id=v_tx,status='submitted',updated_at=now()
   where id=v_row.id;
  return jsonb_build_object('ok',true);
exception when unique_violation then return jsonb_build_object('ok',false,'error','invalid_state');
when others then return jsonb_build_object('ok',false,'error','server');
end;
$function$;
