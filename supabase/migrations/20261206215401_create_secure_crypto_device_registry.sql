create table if not exists public.crypto_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_name text not null check (char_length(device_name) between 1 and 80),
  operating_system text not null check (operating_system in ('windows','macos','linux')),
  app_version text,
  status text not null default 'pending' check (status in ('pending','paired','revoked')),
  credential_hash text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz,
  revoked_at timestamptz,
  constraint crypto_devices_credential_hash_unique unique (credential_hash),
  constraint crypto_devices_paired_has_credential check (status <> 'paired' or credential_hash is not null)
);

create table if not exists public.crypto_device_pairing_challenges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  device_name text not null check (char_length(device_name) between 1 and 80),
  operating_system text not null check (operating_system in ('windows','macos','linux')),
  code_hash text not null unique,
  challenge_secret_hash text not null,
  status text not null default 'pending' check (status in ('pending','approved','consumed','expired','revoked')),
  device_id uuid references public.crypto_devices(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  approved_at timestamptz,
  consumed_at timestamptz,
  constraint crypto_device_pairing_expiry check (expires_at > created_at)
);

create index if not exists crypto_devices_user_created_idx on public.crypto_devices(user_id, created_at desc);
create index if not exists crypto_devices_user_status_idx on public.crypto_devices(user_id, status);
create index if not exists crypto_pairing_pending_expiry_idx on public.crypto_device_pairing_challenges(expires_at) where status in ('pending','approved');
create index if not exists crypto_pairing_user_idx on public.crypto_device_pairing_challenges(user_id, created_at desc);

alter table public.crypto_devices enable row level security;
alter table public.crypto_device_pairing_challenges enable row level security;

revoke all on public.crypto_devices from anon, authenticated;
revoke all on public.crypto_device_pairing_challenges from anon, authenticated;
grant select on public.crypto_devices to authenticated;

drop policy if exists "Users can view their own crypto devices" on public.crypto_devices;
create policy "Users can view their own crypto devices"
on public.crypto_devices for select to authenticated
using ((select auth.uid()) = user_id);

comment on table public.crypto_devices is 'User-owned desktop companion devices. Device credentials are stored only as cryptographic hashes; writes are server-only.';
comment on table public.crypto_device_pairing_challenges is 'Single-use short-lived desktop pairing challenges. All access is server-only; only hashes of codes and challenge secrets are stored.';
