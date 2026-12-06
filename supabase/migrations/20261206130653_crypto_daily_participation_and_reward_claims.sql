create table if not exists public.crypto_opportunity_participations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  opportunity_id uuid not null references public.crypto_opportunities(id) on delete restrict,
  activity_date date not null default (now() at time zone 'utc')::date,
  activity_type text not null default 'daily_checkin' check (activity_type in ('started','daily_checkin','completed','claim_submitted')),
  member_note text,
  created_at timestamptz not null default now(),
  unique (user_id, opportunity_id, activity_date)
);
create table if not exists public.crypto_opportunity_claims (
  id uuid primary key default gen_random_uuid(),
  participation_id uuid not null references public.crypto_opportunity_participations(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade,
  opportunity_id uuid not null references public.crypto_opportunities(id) on delete restrict,
  claimed_amount numeric(30,12) not null check (claimed_amount > 0),
  asset_symbol text not null check (length(trim(asset_symbol)) between 1 and 20),
  asset_network text,
  provider_event_id text,
  transaction_hash text,
  evidence_url text not null check (evidence_url ~ '^https://'),
  member_note text,
  status text not null default 'pending' check (status in ('pending','reviewing','confirmed','rejected')),
  verified_amount numeric(30,12),
  verified_asset_symbol text,
  admin_note text,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint crypto_claim_verified_amount_positive check (verified_amount is null or verified_amount > 0)
);
create unique index if not exists crypto_opportunity_claims_provider_event_uidx on public.crypto_opportunity_claims(provider_event_id) where provider_event_id is not null and length(trim(provider_event_id)) > 0;
create index if not exists crypto_participations_user_date_idx on public.crypto_opportunity_participations(user_id, activity_date desc);
create index if not exists crypto_participations_opportunity_idx on public.crypto_opportunity_participations(opportunity_id, activity_date desc);
create index if not exists crypto_claims_user_status_idx on public.crypto_opportunity_claims(user_id, status, created_at desc);
create index if not exists crypto_claims_opportunity_idx on public.crypto_opportunity_claims(opportunity_id, created_at desc);
alter table public.crypto_opportunity_participations enable row level security;
alter table public.crypto_opportunity_claims enable row level security;
drop policy if exists "Members read own crypto participations" on public.crypto_opportunity_participations;
create policy "Members read own crypto participations" on public.crypto_opportunity_participations for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));
drop policy if exists "Members create own verified opportunity participation" on public.crypto_opportunity_participations;
create policy "Members create own verified opportunity participation" on public.crypto_opportunity_participations for insert to authenticated with check (user_id = auth.uid() and exists (select 1 from public.crypto_opportunities o where o.id = opportunity_id and o.verification_status = 'verified'));
drop policy if exists "Members read own crypto reward claims" on public.crypto_opportunity_claims;
create policy "Members read own crypto reward claims" on public.crypto_opportunity_claims for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));
drop policy if exists "Members submit own crypto reward claims" on public.crypto_opportunity_claims;
create policy "Members submit own crypto reward claims" on public.crypto_opportunity_claims for insert to authenticated with check (user_id = auth.uid() and exists (select 1 from public.crypto_opportunity_participations p join public.crypto_opportunities o on o.id = p.opportunity_id where p.id = participation_id and p.user_id = auth.uid() and p.opportunity_id = crypto_opportunity_claims.opportunity_id and o.verification_status = 'verified'));
grant select, insert on public.crypto_opportunity_participations to authenticated;
grant select, insert on public.crypto_opportunity_claims to authenticated;
revoke all on public.crypto_opportunity_participations from anon;
revoke all on public.crypto_opportunity_claims from anon;
create or replace function public.admin_review_crypto_reward_claim(p_claim_id uuid,p_status text,p_verified_amount numeric default null,p_verified_asset_symbol text default null,p_admin_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_claim public.crypto_opportunity_claims%rowtype;
begin
 if auth.uid() is null or not public.has_role(auth.uid(),'admin') then raise exception 'Forbidden: administrator access required'; end if;
 if p_status not in ('reviewing','confirmed','rejected') then raise exception 'Invalid claim review status'; end if;
 select * into v_claim from public.crypto_opportunity_claims where id=p_claim_id for update;
 if not found then raise exception 'Claim not found'; end if;
 if v_claim.status in ('confirmed','rejected') then raise exception 'This claim has already been finalized'; end if;
 if p_status='confirmed' then
  if p_verified_amount is null or p_verified_amount<=0 or nullif(trim(p_verified_asset_symbol),'') is null then raise exception 'Confirmed claims require a positive verified amount and asset symbol'; end if;
  if v_claim.provider_event_id is null and v_claim.transaction_hash is null then raise exception 'A provider event ID or transaction hash is required for confirmation'; end if;
 end if;
 update public.crypto_opportunity_claims set status=p_status,verified_amount=case when p_status='confirmed' then p_verified_amount else null end,verified_asset_symbol=case when p_status='confirmed' then upper(trim(p_verified_asset_symbol)) else null end,admin_note=nullif(trim(p_admin_note),''),reviewed_by=auth.uid(),reviewed_at=now() where id=p_claim_id;
 insert into public.crypto_audit_events(actor_user_id,action,target_type,target_id,metadata) values(auth.uid(),'crypto_reward_claim_'||p_status,'crypto_opportunity_claim',p_claim_id,jsonb_build_object('member_id',v_claim.user_id,'opportunity_id',v_claim.opportunity_id,'verified_amount',case when p_status='confirmed' then p_verified_amount else null end,'verified_asset_symbol',case when p_status='confirmed' then upper(trim(p_verified_asset_symbol)) else null end));
end; $$;
revoke all on function public.admin_review_crypto_reward_claim(uuid,text,numeric,text,text) from public,anon;
grant execute on function public.admin_review_crypto_reward_claim(uuid,text,numeric,text,text) to authenticated;