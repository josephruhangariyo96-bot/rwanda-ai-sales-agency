-- Make event ingestion idempotent even when two collectors submit the same event concurrently.
-- PostgreSQL permits multiple NULLs, while every collector event uses a non-null UUID key.
create unique index if not exists crypto_member_pool_snapshots_watcher_event_uidx
  on public.crypto_member_pool_snapshots (watcher_id, provider_account_ref)
  where provider_account_ref is not null;

comment on index public.crypto_member_pool_snapshots_watcher_event_uidx is
  'Prevents duplicate collector event IDs for the same watcher; does not establish provider authenticity.';
