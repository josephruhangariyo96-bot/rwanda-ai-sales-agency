-- Authenticated cross-user isolation tests for the sitewide notification inbox.
-- Run after 20261222223000_add_sitewide_notification_event_foundation.sql.
begin;
select plan(8);

insert into auth.users (id, aud, role, email, created_at, updated_at)
values
  ('10000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'notification-a@example.invalid', now(), now()),
  ('10000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'notification-b@example.invalid', now(), now())
on conflict (id) do nothing;

insert into public.user_notifications (
  recipient_user_id, source_table, source_record_id, event_key,
  event_type, module_key, title_key, metadata
) values
  ('10000000-0000-4000-8000-000000000001', 'test', '20000000-0000-4000-8000-000000000001', 'created', 'test.created', 'test', 'notifications.request_received', '{"status":"created"}'),
  ('10000000-0000-4000-8000-000000000002', 'test', '20000000-0000-4000-8000-000000000002', 'created', 'test.created', 'test', 'notifications.request_received', '{"status":"created"}')
on conflict (recipient_user_id, source_table, source_record_id, event_key) do nothing;

insert into public.notification_preferences (user_id, sound_enabled)
values
  ('10000000-0000-4000-8000-000000000001', true),
  ('10000000-0000-4000-8000-000000000002', false)
on conflict (user_id) do update set sound_enabled = excluded.sound_enabled;

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

select is(
  (select count(*)::integer from public.user_notifications),
  1,
  'user A sees exactly their own notification'
);
select is(
  (select count(*)::integer from public.user_notifications where recipient_user_id = '10000000-0000-4000-8000-000000000002'),
  0,
  'user A cannot read user B notification'
);
select is(
  (select count(*)::integer from public.notification_preferences),
  1,
  'user A sees only their own notification preferences'
);
select is(
  (select sound_enabled from public.notification_preferences where user_id = '10000000-0000-4000-8000-000000000001'),
  true,
  'user A reads their own sound preference'
);

update public.user_notifications
set is_read = true, read_at = now()
where recipient_user_id = '10000000-0000-4000-8000-000000000002';
select is(
  (select count(*)::integer from public.user_notifications where recipient_user_id = '10000000-0000-4000-8000-000000000002' and is_read),
  0,
  'user A cannot mark user B notification as read'
);

update public.notification_preferences
set sound_enabled = false
where user_id = '10000000-0000-4000-8000-000000000002';
select is(
  (select sound_enabled from public.notification_preferences where user_id = '10000000-0000-4000-8000-000000000001'),
  true,
  'user A cannot change user B notification preferences'
);

update public.user_notifications
set is_read = true, read_at = now()
where recipient_user_id = '10000000-0000-4000-8000-000000000001';
select is(
  (select count(*)::integer from public.user_notifications where recipient_user_id = '10000000-0000-4000-8000-000000000001' and is_read),
  1,
  'user A can mark their own notification as read'
);

update public.notification_preferences
set sound_enabled = false
where user_id = '10000000-0000-4000-8000-000000000001';
select is(
  (select sound_enabled from public.notification_preferences where user_id = '10000000-0000-4000-8000-000000000001'),
  false,
  'user A can update their own sound preference'
);

reset role;
select * from finish();
rollback;
