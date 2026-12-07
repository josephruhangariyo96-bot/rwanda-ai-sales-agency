
create table if not exists public.crypto_opportunities (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null check (category in ('pow_mining','airdrop','testnet','faucet','learn_earn','staking')),
  network text,
  official_url text not null check (official_url ~ '^https://'),
  eligibility text,
  geography text,
  deadline timestamptz,
  fees_note text,
  payout_conditions text,
  risk_level text not null default 'unverified' check (risk_level in ('low','medium','high','unverified')),
  verification_status text not null default 'pending' check (verification_status in ('pending','verified','rejected','expired')),
  verified_at timestamptz,
  verified_by uuid references auth.users(id),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.crypto_opportunities enable row level security;
drop policy if exists "Public can read verified crypto opportunities" on public.crypto_opportunities;
create policy "Public can read verified crypto opportunities" on public.crypto_opportunities
for select to anon, authenticated using (verification_status = 'verified');
drop policy if exists "Admins manage crypto opportunities" on public.crypto_opportunities;
create policy "Admins manage crypto opportunities" on public.crypto_opportunities
for all to authenticated using (public.has_role((select auth.uid()), 'admin'::public.app_role))
with check (public.has_role((select auth.uid()), 'admin'::public.app_role));

create table if not exists public.crypto_wallet_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null,
  asset text not null,
  network text not null,
  public_address text not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  unique(user_id, network, public_address)
);
alter table public.crypto_wallet_addresses enable row level security;
drop policy if exists "Users manage own public wallet addresses" on public.crypto_wallet_addresses;
create policy "Users manage own public wallet addresses" on public.crypto_wallet_addresses
for all to authenticated using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
drop policy if exists "Admins read wallet addresses" on public.crypto_wallet_addresses;
create policy "Admins read wallet addresses" on public.crypto_wallet_addresses
for select to authenticated using (public.has_role((select auth.uid()), 'admin'::public.app_role));

create table if not exists public.crypto_withdrawal_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  asset text not null,
  network text not null,
  amount numeric(30,10) not null check (amount > 0),
  destination_address text not null,
  tx_hash text,
  status text not null default 'recorded' check (status in ('recorded','pending','confirmed','failed')),
  provider_reference text,
  created_at timestamptz not null default now()
);
alter table public.crypto_withdrawal_records enable row level security;
drop policy if exists "Users manage own withdrawal records" on public.crypto_withdrawal_records;
create policy "Users manage own withdrawal records" on public.crypto_withdrawal_records
for all to authenticated using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
drop policy if exists "Admins read withdrawal records" on public.crypto_withdrawal_records;
create policy "Admins read withdrawal records" on public.crypto_withdrawal_records
for select to authenticated using (public.has_role((select auth.uid()), 'admin'::public.app_role));

create table if not exists public.crypto_referral_commissions (
  id uuid primary key default gen_random_uuid(),
  referrer_user_id uuid not null references auth.users(id) on delete restrict,
  referred_user_id uuid not null references auth.users(id) on delete restrict,
  source_provider text not null,
  provider_event_id text not null,
  gross_verified_amount numeric(30,10) not null check (gross_verified_amount >= 0),
  commission_rate numeric(7,4) not null check (commission_rate >= 0 and commission_rate <= 100),
  commission_amount numeric(30,10) not null check (commission_amount >= 0),
  asset text not null,
  status text not null default 'pending' check (status in ('pending','approved','paid','reversed')),
  created_at timestamptz not null default now(),
  unique(source_provider, provider_event_id)
);
alter table public.crypto_referral_commissions enable row level security;
drop policy if exists "Users read own referral commissions" on public.crypto_referral_commissions;
create policy "Users read own referral commissions" on public.crypto_referral_commissions
for select to authenticated using ((select auth.uid()) = referrer_user_id);
drop policy if exists "Admins manage referral commissions" on public.crypto_referral_commissions;
create policy "Admins manage referral commissions" on public.crypto_referral_commissions
for all to authenticated using (public.has_role((select auth.uid()), 'admin'::public.app_role))
with check (public.has_role((select auth.uid()), 'admin'::public.app_role));

create table if not exists public.crypto_audit_events (
  id bigint generated always as identity primary key,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  target_type text,
  target_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.crypto_audit_events enable row level security;
drop policy if exists "Admins read crypto audit events" on public.crypto_audit_events;
create policy "Admins read crypto audit events" on public.crypto_audit_events
for select to authenticated using (public.has_role((select auth.uid()), 'admin'::public.app_role));
revoke all on public.crypto_audit_events from anon, authenticated;
grant select on public.crypto_audit_events to authenticated;
grant select on public.crypto_opportunities to anon, authenticated;
grant insert, update, delete on public.crypto_opportunities to authenticated;
grant select, insert, update, delete on public.crypto_wallet_addresses to authenticated;
grant select, insert, update, delete on public.crypto_withdrawal_records to authenticated;
grant select, insert, update, delete on public.crypto_referral_commissions to authenticated;
