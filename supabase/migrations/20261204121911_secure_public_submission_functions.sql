create unique index if not exists payment_requests_crypto_tx_hash_unique on public.payment_requests (crypto_tx_hash) where crypto_tx_hash is not null;
create unique index if not exists payment_requests_momo_tx_id_unique on public.payment_requests (momo_transaction_id) where momo_transaction_id is not null;

create or replace function public.submit_lead(p_payload jsonb, p_ip_hash text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_count integer;
begin
 if p_ip_hash is null or length(p_ip_hash) <> 64 then return jsonb_build_object('ok',false,'error','server'); end if;
 select count(*) into v_count from public.leads where ip_hash=p_ip_hash and created_at > now()-interval '10 minutes';
 if v_count >= 5 then return jsonb_build_object('ok',false,'error','rate_limited'); end if;
 insert into public.leads(kind,name,email,phone,company,country,service,budget,timeline,message,language,consent,ip_hash)
 values ((p_payload->>'kind')::public.lead_kind, left(p_payload->>'name',100), lower(left(p_payload->>'email',255)),
 nullif(left(p_payload->>'phone',40),''),nullif(left(p_payload->>'company',120),''),nullif(left(p_payload->>'country',80),''),
 nullif(left(p_payload->>'service',60),''),nullif(left(p_payload->>'budget',60),''),nullif(left(p_payload->>'timeline',60),''),
 left(p_payload->>'message',3000),coalesce(p_payload->>'language','en'),(p_payload->>'consent')::boolean,p_ip_hash);
 return jsonb_build_object('ok',true);
exception when others then return jsonb_build_object('ok',false,'error','server');
end $$;

create or replace function public.create_payment_request(p_payload jsonb,p_ip_hash text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_plan public.pricing_plans%rowtype; v_settings public.site_settings%rowtype; v_ref text; v_count integer; v_method text;
begin
 if p_ip_hash is null or length(p_ip_hash) <> 64 then return jsonb_build_object('ok',false,'error','server'); end if;
 select count(*) into v_count from public.payment_requests where ip_hash=p_ip_hash and created_at > now()-interval '10 minutes';
 if v_count >= 5 then return jsonb_build_object('ok',false,'error','rate_limited'); end if;
 select * into v_plan from public.pricing_plans where slug=p_payload->>'plan' and active=true;
 if not found then return jsonb_build_object('ok',false,'error','not_found'); end if;
 v_method:=coalesce(p_payload->>'method','momo');
 if v_method not in ('momo','crypto') then return jsonb_build_object('ok',false,'error','not_found'); end if;
 if v_method='crypto' then
   select * into v_settings from public.site_settings where id=1;
   if not coalesce(v_settings.crypto_enabled,false) or v_settings.crypto_wallet_address !~ '^T[1-9A-HJ-NP-Za-km-z]{33}$' then return jsonb_build_object('ok',false,'error','crypto_disabled'); end if;
 end if;
 v_ref:='RAS-'||upper(substr(encode(gen_random_bytes(8),'hex'),1,6));
 insert into public.payment_requests(reference,name,email,phone,plan,amount_usd,ip_hash,method,crypto_network)
 values(v_ref,left(p_payload->>'name',100),lower(left(p_payload->>'email',255)),nullif(left(p_payload->>'phone',40),''),v_plan.slug,v_plan.price_usd,p_ip_hash,v_method,case when v_method='crypto' then v_settings.crypto_network else null end);
 return jsonb_build_object('ok',true,'reference',v_ref,'amountUsd',v_plan.price_usd);
exception when others then return jsonb_build_object('ok',false,'error','server');
end $$;

create or replace function public.lookup_payment(p_reference text,p_email text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_row public.payment_requests%rowtype;
begin
 select * into v_row from public.payment_requests where reference=upper(p_reference) and email=lower(p_email);
 if not found then return jsonb_build_object('ok',false,'error','not_found'); end if;
 return jsonb_build_object('ok',true,'reference',v_row.reference,'plan',v_row.plan,'amountUsd',v_row.amount_usd,'status',v_row.status,'method',v_row.method);
end $$;

create or replace function public.submit_payment_proof(p_reference text,p_email text,p_payer_number text,p_transaction_id text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_row public.payment_requests%rowtype;
begin
 select * into v_row from public.payment_requests where reference=upper(p_reference) and email=lower(p_email) and method='momo' for update;
 if not found then return jsonb_build_object('ok',false,'error','not_found'); end if;
 if v_row.status not in ('awaiting_payment','rejected') then return jsonb_build_object('ok',false,'error','invalid_state'); end if;
 if exists(select 1 from public.payment_requests where momo_transaction_id=p_transaction_id and id<>v_row.id) then return jsonb_build_object('ok',false,'error','invalid_state'); end if;
 update public.payment_requests set payer_momo_number=p_payer_number,momo_transaction_id=p_transaction_id,status='submitted',updated_at=now() where id=v_row.id;
 return jsonb_build_object('ok',true);
exception when others then return jsonb_build_object('ok',false,'error','server');
end $$;

create or replace function public.submit_crypto_proof(p_reference text,p_email text,p_tx_hash text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_row public.payment_requests%rowtype;
begin
 select * into v_row from public.payment_requests where reference=upper(p_reference) and email=lower(p_email) and method='crypto' for update;
 if not found then return jsonb_build_object('ok',false,'error','not_found'); end if;
 if v_row.status not in ('awaiting_payment','rejected') then return jsonb_build_object('ok',false,'error','invalid_state'); end if;
 if exists(select 1 from public.payment_requests where crypto_tx_hash=p_tx_hash and id<>v_row.id) then return jsonb_build_object('ok',false,'error','invalid_state'); end if;
 update public.payment_requests set crypto_tx_hash=p_tx_hash,status='submitted',updated_at=now() where id=v_row.id;
 return jsonb_build_object('ok',true);
exception when others then return jsonb_build_object('ok',false,'error','server');
end $$;

revoke all on function public.submit_lead(jsonb,text) from public;
revoke all on function public.create_payment_request(jsonb,text) from public;
revoke all on function public.lookup_payment(text,text) from public;
revoke all on function public.submit_payment_proof(text,text,text,text) from public;
revoke all on function public.submit_crypto_proof(text,text,text) from public;
grant execute on function public.submit_lead(jsonb,text) to anon, authenticated;
grant execute on function public.create_payment_request(jsonb,text) to anon, authenticated;
grant execute on function public.lookup_payment(text,text) to anon, authenticated;
grant execute on function public.submit_payment_proof(text,text,text,text) to anon, authenticated;
grant execute on function public.submit_crypto_proof(text,text,text) to anon, authenticated;
