create table if not exists public.owner_mining_devices (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete restrict,
  provider text not null check (provider in ('viabtc','f2pool','antpool','other')),
  asset text not null default 'BTC',
  algorithm text not null default 'SHA-256',
  device_label text not null,
  device_model text,
  worker_name text,
  pool_endpoint text,
  status text not null default 'planned' check (status in ('planned','configured','online','paused','offline','retired')),
  hardware_evidence_url text,
  provider_account_reference text,
  notes text,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint owner_mining_device_label_nonempty check (length(trim(device_label)) between 2 and 120)
);

create table if not exists public.owner_mining_payouts (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete restrict,
  device_id uuid references public.owner_mining_devices(id) on delete restrict,
  provider text not null check (provider in ('viabtc','f2pool','antpool','other')),
  asset text not null default 'BTC',
  amount numeric(30,12) not null check (amount > 0),
  status text not null default 'pending_evidence' check (status in ('pending_evidence','confirmed','rejected')),
  provider_payout_reference text not null,
  transaction_hash text,
  evidence_url text,
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint owner_mining_payout_reference_nonempty check (length(trim(provider_payout_reference)) between 3 and 180),
  constraint owner_mining_payout_confirmed_evidence check (
    status <> 'confirmed' or
    (transaction_hash is not null and length(trim(transaction_hash)) >= 12 and evidence_url is not null and confirmed_at is not null)
  ),
  constraint owner_mining_payout_unique_provider_ref unique (provider, provider_payout_reference)
);

create index if not exists owner_mining_devices_owner_idx on public.owner_mining_devices(owner_user_id, created_at desc);
create index if not exists owner_mining_payouts_owner_idx on public.owner_mining_payouts(owner_user_id, created_at desc);
create index if not exists owner_mining_payouts_device_idx on public.owner_mining_payouts(device_id);

alter table public.owner_mining_devices enable row level security;
alter table public.owner_mining_payouts enable row level security;

drop policy if exists owner_mining_devices_admin_owner_access on public.owner_mining_devices;
create policy owner_mining_devices_admin_owner_access
on public.owner_mining_devices
for all to authenticated
using (
  owner_user_id = (select auth.uid())
  and exists (
    select 1 from public.user_roles r
    where r.user_id = (select auth.uid()) and r.role::text = 'admin'
  )
)
with check (
  owner_user_id = (select auth.uid())
  and created_by = (select auth.uid())
  and exists (
    select 1 from public.user_roles r
    where r.user_id = (select auth.uid()) and r.role::text = 'admin'
  )
);

drop policy if exists owner_mining_payouts_admin_owner_access on public.owner_mining_payouts;
create policy owner_mining_payouts_admin_owner_access
on public.owner_mining_payouts
for all to authenticated
using (
  owner_user_id = (select auth.uid())
  and exists (
    select 1 from public.user_roles r
    where r.user_id = (select auth.uid()) and r.role::text = 'admin'
  )
)
with check (
  owner_user_id = (select auth.uid())
  and exists (
    select 1 from public.user_roles r
    where r.user_id = (select auth.uid()) and r.role::text = 'admin'
  )
);

revoke all on public.owner_mining_devices, public.owner_mining_payouts from anon;
grant select, insert, update on public.owner_mining_devices, public.owner_mining_payouts to authenticated;
