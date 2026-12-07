-- Persist the admin's independent verification attestation server-side.
-- The browser checkbox alone is not an authorization boundary; the server action
-- must pass true and the database function enforces it before any reward credit.
drop function if exists public.admin_review_crypto_reward_claim(uuid,uuid,text,numeric,text,text,text,text);

create or replace function public.admin_review_crypto_reward_claim(
 p_actor_user_id uuid,
 p_claim_id uuid,
 p_status text,
 p_verified_amount numeric default null,
 p_verified_asset_symbol text default null,
 p_admin_note text default null,
 p_provider_event_id text default null,
 p_transaction_hash text default null,
 p_admin_attested boolean default false
) returns void
language plpgsql security definer set search_path = public as $$
declare
 v_claim public.crypto_opportunity_claims%rowtype;
 v_asset text;
 v_event_id text;
 v_tx_hash text;
 v_inserted integer;
begin
 if p_actor_user_id is null or not public.has_role(p_actor_user_id,'admin') then
   raise exception 'Forbidden: administrator access required';
 end if;
 if p_status not in ('reviewing','confirmed','rejected') then
   raise exception 'Invalid claim review status';
 end if;
 select * into v_claim from public.crypto_opportunity_claims where id=p_claim_id for update;
 if not found then raise exception 'Claim not found'; end if;
 if v_claim.status in ('confirmed','rejected') then raise exception 'This claim has already been finalized'; end if;

 v_event_id := coalesce(nullif(trim(p_provider_event_id),''), nullif(trim(v_claim.provider_event_id),''));
 v_tx_hash := coalesce(nullif(trim(p_transaction_hash),''), nullif(trim(v_claim.transaction_hash),''));
 if p_status='confirmed' then
   if p_admin_attested is distinct from true then
     raise exception 'Independent provider or explorer verification attestation is required';
   end if;
   if p_verified_amount is null or p_verified_amount<=0 or nullif(trim(p_verified_asset_symbol),'') is null then
     raise exception 'Confirmed claims require a positive verified amount and asset symbol';
   end if;
   if v_event_id is null and v_tx_hash is null then
     raise exception 'A provider event ID or transaction hash verified by the server is required';
   end if;
 end if;
 v_asset := upper(trim(p_verified_asset_symbol));

 update public.crypto_opportunity_claims
 set status=p_status,
     provider_event_id=coalesce(v_event_id,provider_event_id),
     transaction_hash=coalesce(v_tx_hash,transaction_hash),
     verified_amount=case when p_status='confirmed' then p_verified_amount else null end,
     verified_asset_symbol=case when p_status='confirmed' then v_asset else null end,
     admin_note=nullif(trim(p_admin_note),''),
     reviewed_by=p_actor_user_id, reviewed_at=now()
 where id=p_claim_id;

 if p_status='confirmed' then
   insert into public.crypto_reward_ledger(user_id,claim_id,asset_symbol,amount)
   values(v_claim.user_id,p_claim_id,v_asset,p_verified_amount)
   on conflict (claim_id) do nothing;
   get diagnostics v_inserted = row_count;
   if v_inserted = 1 then
     insert into public.crypto_member_balances(user_id,asset_symbol,available_amount,updated_at)
     values(v_claim.user_id,v_asset,p_verified_amount,now())
     on conflict (user_id,asset_symbol) do update
       set available_amount=public.crypto_member_balances.available_amount + excluded.available_amount,
           updated_at=now();
   end if;
 end if;
 insert into public.crypto_audit_events(actor_user_id,action,target_type,target_id,metadata)
 values(p_actor_user_id,'crypto_reward_claim_'||p_status,'crypto_opportunity_claim',p_claim_id,
 jsonb_build_object('member_id',v_claim.user_id,'opportunity_id',v_claim.opportunity_id,
 'verified_amount',case when p_status='confirmed' then p_verified_amount else null end,
 'verified_asset_symbol',case when p_status='confirmed' then v_asset else null end,
 'provider_event_id',v_event_id,'transaction_hash',v_tx_hash,
 'admin_independently_attested',p_admin_attested));
end; $$;

revoke all on function public.admin_review_crypto_reward_claim(uuid,uuid,text,numeric,text,text,text,text,boolean) from public,anon,authenticated;
grant execute on function public.admin_review_crypto_reward_claim(uuid,uuid,text,numeric,text,text,text,text,boolean) to service_role;
