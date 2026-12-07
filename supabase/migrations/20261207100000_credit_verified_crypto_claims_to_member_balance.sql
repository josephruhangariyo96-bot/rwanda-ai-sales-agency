-- Global member reward balances: append-only, idempotent crediting on admin-confirmed claims.
create table if not exists public.crypto_member_balances (
  user_id uuid not null references auth.users(id) on delete cascade,
  asset_symbol text not null,
  available_amount numeric(30,12) not null default 0 check (available_amount >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, asset_symbol)
);

create table if not exists public.crypto_reward_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  claim_id uuid not null references public.crypto_opportunity_claims(id) on delete restrict,
  asset_symbol text not null,
  amount numeric(30,12) not null check (amount > 0),
  entry_type text not null default 'reward_credit' check (entry_type = 'reward_credit'),
  created_at timestamptz not null default now(),
  unique (claim_id)
);

alter table public.crypto_member_balances enable row level security;
alter table public.crypto_reward_ledger enable row level security;
drop policy if exists "Members read own crypto balances" on public.crypto_member_balances;
create policy "Members read own crypto balances" on public.crypto_member_balances for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));
drop policy if exists "Members read own crypto reward ledger" on public.crypto_reward_ledger;
create policy "Members read own crypto reward ledger" on public.crypto_reward_ledger for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));
revoke all on public.crypto_member_balances from anon, authenticated;
revoke all on public.crypto_reward_ledger from anon, authenticated;
grant select on public.crypto_member_balances to authenticated;
grant select on public.crypto_reward_ledger to authenticated;

-- Keep claim review server-only, matching the existing service-role boundary.
-- An authorized admin must independently check the provider dashboard / official explorer
-- before passing these references through the server-only review function. Member evidence URLs
-- and manually typed identifiers are not independently verified by this database function.
drop function if exists public.admin_review_crypto_reward_claim(uuid,text,numeric,text,text);
drop function if exists public.admin_review_crypto_reward_claim(uuid,uuid,text,numeric,text,text);

create or replace function public.admin_review_crypto_reward_claim(
 p_actor_user_id uuid,
 p_claim_id uuid,
 p_status text,
 p_verified_amount numeric default null,
 p_verified_asset_symbol text default null,
 p_admin_note text default null,
 p_provider_event_id text default null,
 p_transaction_hash text default null
) returns void
language plpgsql security definer set search_path = '' as $$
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

 -- Only administrator-entered references may authorize a confirmed credit.
 v_event_id := nullif(trim(p_provider_event_id),'');
 v_tx_hash := nullif(trim(p_transaction_hash),'');
 if p_status='confirmed' then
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
     provider_event_id=case when p_status='confirmed' then v_event_id else coalesce(v_event_id,provider_event_id) end,
     transaction_hash=case when p_status='confirmed' then v_tx_hash else coalesce(v_tx_hash,transaction_hash) end,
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
 'provider_event_id',v_event_id,'transaction_hash',v_tx_hash));
end; $$;

revoke all on function public.admin_review_crypto_reward_claim(uuid,uuid,text,numeric,text,text,text,text) from public,anon,authenticated;
grant execute on function public.admin_review_crypto_reward_claim(uuid,uuid,text,numeric,text,text,text,text) to service_role;
