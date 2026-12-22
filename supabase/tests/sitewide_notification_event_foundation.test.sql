begin;
select plan(20);

select has_table('public', 'user_notifications', 'notification event table exists');
select has_table('public', 'notification_preferences', 'notification preferences table exists');

select ok(
  (select relrowsecurity from pg_class where oid = 'public.user_notifications'::regclass),
  'notification events enforce RLS'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.notification_preferences'::regclass),
  'notification preferences enforce RLS'
);

select ok(
  has_table_privilege('authenticated', 'public.user_notifications', 'SELECT')
  and not has_table_privilege('anon', 'public.user_notifications', 'SELECT')
  and not has_table_privilege('authenticated', 'public.user_notifications', 'INSERT'),
  'only signed-in users can read notifications and clients cannot insert them'
);
select ok(
  has_column_privilege('authenticated', 'public.user_notifications', 'is_read', 'UPDATE')
  and has_column_privilege('authenticated', 'public.user_notifications', 'read_at', 'UPDATE')
  and not has_column_privilege('authenticated', 'public.user_notifications', 'recipient_user_id', 'UPDATE')
  and not has_column_privilege('authenticated', 'public.user_notifications', 'metadata', 'UPDATE'),
  'recipients can update read state only'
);
select ok(
  has_table_privilege('authenticated', 'public.notification_preferences', 'SELECT')
  and has_table_privilege('authenticated', 'public.notification_preferences', 'INSERT')
  and not has_table_privilege('anon', 'public.notification_preferences', 'SELECT'),
  'preferences are available only to authenticated users'
);

select ok(
  exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'user_notifications'
      and policyname = 'Recipients read their own notifications'
      and qual like '%auth.uid%'
  ),
  'notification read policy is recipient-scoped'
);
select ok(
  exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'notification_preferences'
      and policyname = 'Users update their own notification preferences'
      and qual like '%auth.uid%'
      and with_check like '%auth.uid%'
  ),
  'preference update policy is owner-scoped'
);

select ok(
  exists (
    select 1 from pg_constraint
    where conrelid = 'public.user_notifications'::regclass
      and conname = 'user_notifications_event_key_unique'
  ),
  'notification event keys are unique per recipient and source'
);

select ok(
  exists (
    select 1 from pg_proc p
    where p.oid = 'public.emit_user_notification_event()'::regprocedure
      and p.prosecdef
      and coalesce(array_to_string(p.proconfig, ','), '') like '%search_path=%'
  ),
  'trigger function is SECURITY DEFINER with a pinned search_path'
);
select ok(
  not has_function_privilege('anon', 'public.emit_user_notification_event()', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.emit_user_notification_event()', 'EXECUTE'),
  'clients cannot execute the trigger function directly'
);

select is(
  (select count(*)::integer from pg_trigger
   where not tgisinternal and tgname in (
     'notify_leads_event',
     'notify_payment_requests_event',
     'notify_orders_event',
     'notify_wallet_deposit_requests_event',
     'notify_wallet_withdrawal_requests_event',
     'notify_crypto_mining_purchase_requests_event',
     'notify_crypto_mining_profit_withdrawal_requests_event',
     'notify_jobs_employer_registrations_event'
   )),
  8,
  'all eight supported request sources have notification triggers'
);

select ok(
  exists (
    select 1 from pg_indexes
    where schemaname = 'public' and tablename = 'user_notifications'
      and indexname = 'user_notifications_unread_idx'
  ),
  'unread notifications have a partial index'
);

select ok(
  exists (
    select 1 from pg_attribute
    where attrelid = 'public.user_notifications'::regclass
      and attname = 'metadata' and not attisdropped
  ),
  'notification metadata column exists for non-sensitive status hints'
);

select ok(
  not has_table_privilege('authenticated', 'public.user_notifications', 'DELETE')
  and not has_table_privilege('authenticated', 'public.notification_preferences', 'DELETE'),
  'authenticated users cannot delete notification events or preferences'
);

select ok(
  has_column_privilege('authenticated', 'public.notification_preferences', 'sound_enabled', 'UPDATE')
  and has_column_privilege('authenticated', 'public.notification_preferences', 'tone_key', 'UPDATE')
  and has_column_privilege('authenticated', 'public.notification_preferences', 'volume', 'UPDATE')
  and not has_column_privilege('authenticated', 'public.notification_preferences', 'user_id', 'UPDATE'),
  'users can change notification preferences but cannot reassign ownership'
);

select ok(
  not has_table_privilege('anon', 'public.user_notifications', 'INSERT,UPDATE,DELETE')
  and not has_table_privilege('anon', 'public.notification_preferences', 'INSERT,UPDATE,DELETE'),
  'anonymous users cannot mutate notification data or preferences'
);

select ok(
  exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'user_notifications'
      and policyname = 'Recipients mark their own notifications read'
      and qual like '%auth.uid%'
      and with_check like '%auth.uid%'
  ),
  'notification read-state updates are constrained to the recipient'
);

select ok(
  exists (
    select 1 from pg_constraint
    where conrelid = 'public.user_notifications'::regclass
      and conname = 'user_notifications_metadata_object'
  ),
  'notification metadata is constrained to JSON objects'
);

select * from finish();
rollback;
