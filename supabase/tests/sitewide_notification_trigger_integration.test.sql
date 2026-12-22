-- Exercise notification triggers using real wallet request rows and trusted admin roles.
-- Runs after 20261222223000_add_sitewide_notification_event_foundation.sql.
begin;
select plan(7);

insert into auth.users (id, aud, role, email, created_at, updated_at)
values
  ('10000000-0000-4000-8000-000000000011', 'authenticated', 'authenticated', 'notification-member@example.invalid', now(), now()),
  ('10000000-0000-4000-8000-000000000012', 'authenticated', 'authenticated', 'notification-admin@example.invalid', now(), now())
on conflict (id) do nothing;

insert into public.user_roles (user_id, role)
values ('10000000-0000-4000-8000-000000000012', 'admin')
on conflict (user_id, role) do nothing;

insert into public.wallet_deposit_requests (
  user_id, currency, amount, method, payer_reference
) values (
  '10000000-0000-4000-8000-000000000011', 'USD', 12.50, 'momo', 'notification-trigger-test'
);

select is(
  (select count(*)::integer from public.user_notifications
   where recipient_user_id = '10000000-0000-4000-8000-000000000011'
     and source_table = 'wallet_deposit_requests'),
  1,
  'wallet deposit insert notifies the requesting member'
);
select is(
  (select count(*)::integer from public.user_notifications
   where recipient_user_id = '10000000-0000-4000-8000-000000000012'
     and source_table = 'wallet_deposit_requests'),
  1,
  'wallet deposit insert notifies an admin from the trusted role table'
);
select is(
  (select metadata from public.user_notifications
   where recipient_user_id = '10000000-0000-4000-8000-000000000011'
     and source_table = 'wallet_deposit_requests'),
  '{"status":"pending"}'::jsonb,
  'notification metadata contains only the generic request status'
);

update public.wallet_deposit_requests
set status = 'approved'
where payer_reference = 'notification-trigger-test';

select is(
  (select count(*)::integer from public.user_notifications
   where recipient_user_id = '10000000-0000-4000-8000-000000000011'
     and source_table = 'wallet_deposit_requests'),
  2,
  'wallet status change emits a distinct member notification'
);
select is(
  (select count(*)::integer from public.user_notifications
   where recipient_user_id = '10000000-0000-4000-8000-000000000012'
     and source_table = 'wallet_deposit_requests'),
  2,
  'wallet status change emits a distinct admin notification'
);

update public.wallet_deposit_requests
set status = 'approved'
where payer_reference = 'notification-trigger-test';

select is(
  (select count(*)::integer from public.user_notifications
   where source_table = 'wallet_deposit_requests'
     and source_record_id = (
       select id from public.wallet_deposit_requests
       where payer_reference = 'notification-trigger-test'
     )),
  4,
  'repeating an unchanged status does not create duplicate events'
);

select is(
  (select count(*)::integer from public.user_notifications
   where source_table = 'wallet_deposit_requests'
     and metadata ?| array['name','email','phone','destination','payer_reference']),
  0,
  'wallet notifications never copy personal or payment destination details'
);

select * from finish();
rollback;
