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
 v_ref:='RAS-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,6));
 insert into public.payment_requests(reference,name,email,phone,plan,amount_usd,ip_hash,method,crypto_network)
 values(v_ref,left(p_payload->>'name',100),lower(left(p_payload->>'email',255)),nullif(left(p_payload->>'phone',40),''),v_plan.slug,v_plan.price_usd,p_ip_hash,v_method,case when v_method='crypto' then v_settings.crypto_network else null end);
 return jsonb_build_object('ok',true,'reference',v_ref,'amountUsd',v_plan.price_usd);
exception when others then return jsonb_build_object('ok',false,'error','server');
end $$;
