-- Member-owned read-only F2Pool watcher links for mobile monitoring.
-- No API tokens, credentials, wallet secrets, or reward balances are stored here.
create table if not exists public.crypto_member_pool_watchers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null default 'f2pool' check (provider = 'f2pool'),
  label text not null check (char_length(label) between 1 and 80),
  currency text not null check (currency ~ '^[a-z0-9-]{2,32}$'),
  read_only_url text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint crypto_member_pool_watchers_f2pool_url check (
    read_only_url ~ '^https://([a-z0-9-]+\.)?f2pool\.com/mining-user-[a-z0-9-]+/[A-Za-z0-9_-]+$'
  ),
  constraint crypto_member_pool_watchers_unique_url unique (user_id, read_only_url)
);

create index if not exists crypto_member_pool_watchers_user_created_idx
  on public.crypto_member_pool_watchers (user_id, created_at desc);

alter table public.crypto_member_pool_watchers enable row level security;
revoke all on public.crypto_member_pool_watchers from anon, authenticated;
grant select, insert, delete on public.crypto_member_pool_watchers to authenticated;

drop policy if exists "Members read their own pool watcher links" on public.crypto_member_pool_watchers;
create policy "Members read their own pool watcher links"
  on public.crypto_member_pool_watchers for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Members add their own pool watcher links" on public.crypto_member_pool_watchers;
create policy "Members add their own pool watcher links"
  on public.crypto_member_pool_watchers for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "Members delete their own pool watcher links" on public.crypto_member_pool_watchers;
create policy "Members delete their own pool watcher links"
  on public.crypto_member_pool_watchers for delete to authenticated
  using (user_id = (select auth.uid()));

comment on table public.crypto_member_pool_watchers is
  'Member-owned F2Pool read-only watcher URLs for mobile monitoring. These links expose read-only pool telemetry and never credit Hub balances.';
