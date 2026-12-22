-- Durable, privacy-safe notification events for the integrated Rwanda AI Sales Agency.
-- This is an additive foundation only: it does not send push/SMS/email or expose source PII.
create table if not exists public.user_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_user_id uuid not null references auth.users(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  source_table text not null,
  source_record_id uuid not null,
  event_key text not null,
  event_type text not null,
  module_key text not null,
  title_key text not null,
  is_read boolean not null default false,
  read_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint user_notifications_event_key_unique
    unique (recipient_user_id, source_table, source_record_id, event_key),
  constraint user_notifications_metadata_object
    check (jsonb_typeof(metadata) = 'object')
);

create index if not exists user_notifications_recipient_created_idx
  on public.user_notifications (recipient_user_id, created_at desc);
create index if not exists user_notifications_unread_idx
  on public.user_notifications (recipient_user_id, created_at desc)
  where is_read = false;

alter table public.user_notifications enable row level security;
revoke all on table public.user_notifications from public, anon, authenticated;
grant select on table public.user_notifications to authenticated;
grant update (is_read, read_at) on table public.user_notifications to authenticated;
grant all on table public.user_notifications to service_role;

create policy "Recipients read their own notifications"
  on public.user_notifications for select to authenticated
  using (recipient_user_id = (select auth.uid()));

create policy "Recipients mark their own notifications read"
  on public.user_notifications for update to authenticated
  using (recipient_user_id = (select auth.uid()))
  with check (recipient_user_id = (select auth.uid()));

create table if not exists public.notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  sound_enabled boolean not null default false,
  tone_key text not null default 'default'
    check (tone_key in ('default', 'soft', 'chime')),
  volume numeric(3,2) not null default 0.65
    check (volume >= 0 and volume <= 1),
  quiet_until timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.notification_preferences enable row level security;
revoke all on table public.notification_preferences from public, anon, authenticated;
grant select, insert on table public.notification_preferences to authenticated;
grant update (sound_enabled, tone_key, volume, quiet_until, updated_at)
  on table public.notification_preferences to authenticated;
grant all on table public.notification_preferences to service_role;

create policy "Users read their own notification preferences"
  on public.notification_preferences for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Users create their own notification preferences"
  on public.notification_preferences for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "Users update their own notification preferences"
  on public.notification_preferences for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Trigger-only function. It emits generic event metadata and never copies names,
-- email addresses, phone numbers, payment destinations, transaction references or message bodies.
create or replace function public.emit_user_notification_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row jsonb := to_jsonb(new);
  v_old jsonb;
  v_record_id uuid;
  v_member_id uuid;
  v_seller_user_id uuid;
  v_status text;
  v_event_key text;
  v_event_type text;
  v_module_key text;
  v_title_key text;
  v_admin record;
begin
  v_record_id := nullif(v_row ->> 'id', '')::uuid;
  if v_record_id is null then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    v_old := to_jsonb(old);
    if (v_old ->> 'status') is not distinct from (v_row ->> 'status')
       and (v_old ->> 'registration_status') is not distinct from (v_row ->> 'registration_status')
       and (v_old ->> 'quote_status') is not distinct from (v_row ->> 'quote_status') then
      return new;
    end if;
  end if;

  v_status := coalesce(
    nullif(v_row ->> 'status', ''),
    nullif(v_row ->> 'registration_status', ''),
    'created'
  ) || case
    when nullif(v_row ->> 'quote_status', '') is not null
      then ':quote:' || (v_row ->> 'quote_status')
    else ''
  end;

  if tg_op = 'INSERT' then
    v_event_key := 'created';
    v_title_key := 'notifications.request_received';
  else
    v_event_key := 'status:' || v_status;
    v_title_key := 'notifications.request_status_changed';
  end if;
  v_event_type := tg_table_name || '.' || v_event_key;

  v_module_key := case tg_table_name
    when 'leads' then 'agency'
    when 'payment_requests' then 'agency'
    when 'orders' then 'ai_market_place'
    when 'wallet_deposit_requests' then 'wallet'
    when 'wallet_withdrawal_requests' then 'wallet'
    when 'crypto_mining_purchase_requests' then 'crypto_harvest_hub'
    when 'crypto_mining_profit_withdrawal_requests' then 'crypto_harvest_hub'
    when 'jobs_employer_registrations' then 'jobs_careers'
    else 'platform'
  end;

  v_member_id := coalesce(
    nullif(v_row ->> 'user_id', '')::uuid,
    nullif(v_row ->> 'member_user_id', '')::uuid
  );

  if v_member_id is null and tg_table_name = 'crypto_mining_profit_withdrawal_requests' then
    v_member_id := nullif(v_row ->> 'member_user_id', '')::uuid;
  end if;

  if v_member_id is not null then
    insert into public.user_notifications (
      recipient_user_id, source_table, source_record_id, event_key,
      event_type, module_key, title_key, metadata
    ) values (
      v_member_id, tg_table_name, v_record_id, v_event_key,
      v_event_type, v_module_key, v_title_key,
      jsonb_build_object('status', v_status)
    )
    on conflict (recipient_user_id, source_table, source_record_id, event_key) do nothing;
  end if;

  -- A marketplace order also notifies its assigned seller, without exposing buyer data.
  if tg_table_name = 'orders' then
    select s.user_id into v_seller_user_id
    from public.marketplace_sellers s
    where s.id = nullif(v_row ->> 'marketplace_seller_id', '')::uuid;

    if v_seller_user_id is not null then
      insert into public.user_notifications (
        recipient_user_id, source_table, source_record_id, event_key,
        event_type, module_key, title_key, metadata
      ) values (
        v_seller_user_id, tg_table_name, v_record_id, v_event_key,
        v_event_type, v_module_key, v_title_key,
        jsonb_build_object('status', v_status)
      )
      on conflict (recipient_user_id, source_table, source_record_id, event_key) do nothing;
    end if;
  end if;

  -- Admin recipients are derived from the trusted role table, never from client input.
  for v_admin in
    select r.user_id
    from public.user_roles r
    where r.role::text = 'admin'
  loop
    insert into public.user_notifications (
      recipient_user_id, source_table, source_record_id, event_key,
      event_type, module_key, title_key, metadata
    ) values (
      v_admin.user_id, tg_table_name, v_record_id, v_event_key,
      v_event_type, v_module_key, v_title_key,
      jsonb_build_object('status', v_status)
    )
    on conflict (recipient_user_id, source_table, source_record_id, event_key) do nothing;
  end loop;

  return new;
end;
$$;

revoke all on function public.emit_user_notification_event() from public, anon, authenticated;

drop trigger if exists notify_leads_event on public.leads;
create trigger notify_leads_event after insert or update of status on public.leads
  for each row execute function public.emit_user_notification_event();

drop trigger if exists notify_payment_requests_event on public.payment_requests;
create trigger notify_payment_requests_event after insert or update of status on public.payment_requests
  for each row execute function public.emit_user_notification_event();

drop trigger if exists notify_orders_event on public.orders;
create trigger notify_orders_event after insert or update of status, quote_status on public.orders
  for each row execute function public.emit_user_notification_event();

drop trigger if exists notify_wallet_deposit_requests_event on public.wallet_deposit_requests;
create trigger notify_wallet_deposit_requests_event after insert or update of status on public.wallet_deposit_requests
  for each row execute function public.emit_user_notification_event();

drop trigger if exists notify_wallet_withdrawal_requests_event on public.wallet_withdrawal_requests;
create trigger notify_wallet_withdrawal_requests_event after insert or update of status on public.wallet_withdrawal_requests
  for each row execute function public.emit_user_notification_event();

drop trigger if exists notify_crypto_mining_purchase_requests_event on public.crypto_mining_purchase_requests;
create trigger notify_crypto_mining_purchase_requests_event after insert or update of status on public.crypto_mining_purchase_requests
  for each row execute function public.emit_user_notification_event();

drop trigger if exists notify_crypto_mining_profit_withdrawal_requests_event on public.crypto_mining_profit_withdrawal_requests;
create trigger notify_crypto_mining_profit_withdrawal_requests_event after insert or update of status on public.crypto_mining_profit_withdrawal_requests
  for each row execute function public.emit_user_notification_event();

drop trigger if exists notify_jobs_employer_registrations_event on public.jobs_employer_registrations;
create trigger notify_jobs_employer_registrations_event after insert or update of registration_status on public.jobs_employer_registrations
  for each row execute function public.emit_user_notification_event();

-- Enable Postgres Changes for the inbox when the standard Supabase publication exists.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'user_notifications'
     ) then
    alter publication supabase_realtime add table public.user_notifications;
  end if;
end;
$$;
