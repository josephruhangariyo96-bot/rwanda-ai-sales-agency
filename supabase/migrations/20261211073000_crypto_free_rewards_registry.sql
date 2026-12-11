-- Free crypto rewards registry and evidence-backed member claims.
-- Campaigns are opportunities, not promises of income. A claim is not USD revenue
-- until a token transfer is independently verified and has a reliable market quote.

create table public.crypto_reward_campaigns (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 5 and 180),
  provider_name text not null check (char_length(btrim(provider_name)) between 2 and 160),
  reward_type text not null check (reward_type in (
    'airdrop','testnet','learn_to_earn','faucet','referral','promotion','other'
  )),
  token_symbol text check (token_symbol is null or token_symbol ~ '^[A-Z0-9]{2,15}$'),
  network text,
  campaign_url text not null check (campaign_url ~ '^https://'),
  official_source_url text not null check (official_source_url ~ '^https://'),
  eligibility_notes text not null check (char_length(btrim(eligibility_notes)) between 10 and 3000),
  reward_description text not null check (char_length(btrim(reward_description)) between 10 and 3000),
  is_free_to_join boolean not null default true,
  requires_purchase boolean not null default false,
  requires_deposit boolean not null default false,
  risk_notes text not null check (char_length(btrim(risk_notes)) between 10 and 3000),
  status text not null default 'pending_review'
    check (status in ('draft','pending_review','active','paused','closed','rejected')),
  starts_at timestamptz,
  ends_at timestamptz,
  verification_notes text,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint crypto_reward_campaign_dates check (ends_at is null or starts_at is null or ends_at > starts_at),
  constraint crypto_reward_campaign_free_label check (
    is_free_to_join or requires_purchase or requires_deposit
  ),
  constraint crypto_reward_campaign_active_review check (
    status <> 'active' or (
      reviewed_by is not null and reviewed_at is not null
      and char_length(btrim(coalesce(verification_notes,''))) >= 20
    )
  )
);

create index crypto_reward_campaigns_active_idx
  on public.crypto_reward_campaigns (status, ends_at, created_at desc);

create table public.crypto_reward_claims (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.crypto_reward_campaigns(id),
  user_id uuid not null references auth.users(id),
  member_note text check (member_note is null or char_length(member_note) <= 2000),
  evidence_url text check (evidence_url is null or evidence_url ~ '^https://'),
  status text not null default 'submitted'
    check (status in ('submitted','under_review','approved','rejected','paid','unverified')),
  token_symbol text check (token_symbol is null or token_symbol ~ '^[A-Z0-9]{2,15}$'),
  network text,
  wallet_public_address text check (wallet_public_address is null or char_length(wallet_public_address) between 8 and 180),
  transaction_hash text check (transaction_hash is null or char_length(transaction_hash) between 20 and 200),
  token_amount numeric(36,18) check (token_amount is null or token_amount >= 0),
  usd_price numeric(24,12) check (usd_price is null or usd_price >= 0),
  usd_value numeric(24,8) check (usd_value is null or usd_value >= 0),
  price_source_url text check (price_source_url is null or price_source_url ~ '^https://'),
  price_observed_at timestamptz,
  value_verified boolean not null default false,
  admin_note text check (admin_note is null or char_length(admin_note) <= 2000),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (campaign_id, user_id),
  constraint crypto_reward_claim_value_consistency check (
    (value_verified = false and usd_value is null and usd_price is null and price_source_url is null and price_observed_at is null)
    or
    (value_verified = true and status = 'paid'
      and token_symbol is not null and network is not null
      and transaction_hash is not null and token_amount > 0
      and usd_price > 0 and usd_value > 0
      and price_source_url is not null and price_observed_at is not null
      and paid_at is not null and reviewed_by is not null and reviewed_at is not null)
  ),
  constraint crypto_reward_claim_paid_requires_tx check (
    status <> 'paid' or (
      transaction_hash is not null and token_amount > 0
      and reviewed_by is not null and reviewed_at is not null and paid_at is not null
    )
  )
);

create index crypto_reward_claims_user_idx
  on public.crypto_reward_claims (user_id, created_at desc);
create index crypto_reward_claims_campaign_idx
  on public.crypto_reward_claims (campaign_id, status);

create table public.crypto_reward_claim_audit (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references public.crypto_reward_claims(id),
  actor_user_id uuid not null references auth.users(id),
  previous_status text not null,
  new_status text not null,
  note text,
  created_at timestamptz not null default now()
);

alter table public.crypto_reward_campaigns enable row level security;
alter table public.crypto_reward_claims enable row level security;
alter table public.crypto_reward_claim_audit enable row level security;

create policy "Public read active crypto reward campaigns"
on public.crypto_reward_campaigns for select to anon
using (status = 'active' and is_free_to_join = true and requires_purchase = false and requires_deposit = false);

create policy "Members read active campaigns and admins all campaigns"
on public.crypto_reward_campaigns for select to authenticated
using (
  (status = 'active' and is_free_to_join = true and requires_purchase = false and requires_deposit = false)
  or public.has_role((select auth.uid()), 'admin'::public.app_role)
);

create policy "Admins create reward campaigns"
on public.crypto_reward_campaigns for insert to authenticated
with check (
  public.has_role((select auth.uid()), 'admin'::public.app_role)
  and created_by = (select auth.uid())
);

create policy "Admins update reward campaigns"
on public.crypto_reward_campaigns for update to authenticated
using (public.has_role((select auth.uid()), 'admin'::public.app_role))
with check (public.has_role((select auth.uid()), 'admin'::public.app_role));

create policy "Members submit own reward claims"
on public.crypto_reward_claims for insert to authenticated
with check (
  user_id = (select auth.uid())
  and status = 'submitted'
  and reviewed_by is null and reviewed_at is null
  and value_verified = false and usd_value is null
  and exists (
    select 1 from public.crypto_reward_campaigns c
    where c.id = campaign_id and c.status = 'active'
      and c.is_free_to_join = true and c.requires_purchase = false and c.requires_deposit = false
  )
);

create policy "Members read own claims and admins all claims"
on public.crypto_reward_claims for select to authenticated
using (
  user_id = (select auth.uid())
  or public.has_role((select auth.uid()), 'admin'::public.app_role)
);

create policy "Admins review reward claims"
on public.crypto_reward_claims for update to authenticated
using (public.has_role((select auth.uid()), 'admin'::public.app_role))
with check (
  public.has_role((select auth.uid()), 'admin'::public.app_role)
  and reviewed_by = (select auth.uid()) and reviewed_at is not null
);

create policy "Admins read reward claim audit"
on public.crypto_reward_claim_audit for select to authenticated
using (public.has_role((select auth.uid()), 'admin'::public.app_role));

grant select on public.crypto_reward_campaigns to anon, authenticated;
grant insert, update, select on public.crypto_reward_campaigns to authenticated;
grant insert, select, update on public.crypto_reward_claims to authenticated;
grant select on public.crypto_reward_claim_audit to authenticated;
grant all on public.crypto_reward_campaigns to service_role;
grant all on public.crypto_reward_claims to service_role;
grant all on public.crypto_reward_claim_audit to service_role;

create or replace function public.audit_crypto_reward_claim_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status
     or new.value_verified is distinct from old.value_verified
     or new.usd_value is distinct from old.usd_value
     or new.transaction_hash is distinct from old.transaction_hash then
    if not public.has_role((select auth.uid()), 'admin'::public.app_role) then
      raise exception 'Only administrators may verify reward claims or token receipts';
    end if;
    if new.reviewed_by is distinct from (select auth.uid()) or new.reviewed_at is null then
      raise exception 'Reward review must record the acting administrator and timestamp';
    end if;
    insert into public.crypto_reward_claim_audit
      (claim_id, actor_user_id, previous_status, new_status, note)
    values
      (new.id, (select auth.uid()), old.status, new.status, new.admin_note);
  end if;
  new.updated_at = now();
  return new;
end;
$$;

create trigger crypto_reward_claim_audit_trigger
before update on public.crypto_reward_claims
for each row execute function public.audit_crypto_reward_claim_changes();

comment on table public.crypto_reward_campaigns is
  'Admin-reviewed crypto reward opportunities. Listings are not promises of token value or payout.';
comment on table public.crypto_reward_claims is
  'Member claims. USD value is only stored after admin verification of an actual token receipt and a timestamped market price source.';
