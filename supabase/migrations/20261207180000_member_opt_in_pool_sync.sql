-- Members explicitly opt in to future automated collection.
-- Permission level 1 exposes hashrate/workers only; all other watcher links stay manual.
alter table public.crypto_member_pool_watchers
  add column if not exists auto_sync_enabled boolean not null default false,
  add column if not exists watcher_permission_level smallint not null default 0;

alter table public.crypto_member_pool_watchers
  drop constraint if exists crypto_member_pool_watchers_sync_permission_check;

alter table public.crypto_member_pool_watchers
  add constraint crypto_member_pool_watchers_sync_permission_check
  check (
    watcher_permission_level in (0, 1)
    and (auto_sync_enabled = false or watcher_permission_level = 1)
  );

create index if not exists crypto_member_pool_watchers_auto_sync_idx
  on public.crypto_member_pool_watchers (created_at asc)
  where auto_sync_enabled = true and watcher_permission_level = 1;

grant update (auto_sync_enabled, watcher_permission_level)
  on public.crypto_member_pool_watchers to authenticated;

drop policy if exists "Members update their own pool watcher sync consent" on public.crypto_member_pool_watchers;
create policy "Members update their own pool watcher sync consent"
  on public.crypto_member_pool_watchers for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

comment on column public.crypto_member_pool_watchers.auto_sync_enabled is
  'Explicit member opt-in for a future permission-1 telemetry collector; no collector is implied to be deployed.';
comment on column public.crypto_member_pool_watchers.watcher_permission_level is
  'Member-attested F2Pool watcher permission: 0 manual-only/unknown, 1 hashrate and workers only. Revenue/payment permissions are excluded.';
