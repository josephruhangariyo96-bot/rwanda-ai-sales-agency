-- Real authenticated flow and cross-user isolation for direct member messaging.
begin;
select plan(10);

insert into auth.users (id, aud, role, email, created_at, updated_at)
values
 ('30000000-0000-4000-8000-000000000011','authenticated','authenticated','msg-flow-a@example.invalid',now(),now()),
 ('30000000-0000-4000-8000-000000000012','authenticated','authenticated','msg-flow-b@example.invalid',now(),now()),
 ('30000000-0000-4000-8000-000000000013','authenticated','authenticated','msg-flow-c@example.invalid',now(),now())
on conflict (id) do nothing;

insert into public.profiles (id, full_name, country, handle)
values
 ('30000000-0000-4000-8000-000000000011','Message Sender','Rwanda','msg_sender'),
 ('30000000-0000-4000-8000-000000000012','Message Recipient','Rwanda','msg_recipient'),
 ('30000000-0000-4000-8000-000000000013','Unrelated Member','Rwanda','msg_other')
on conflict (id) do update set handle = excluded.handle;

set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-4000-8000-000000000011',true);
select set_config('request.jwt.claims','{"sub":"30000000-0000-4000-8000-000000000011","role":"authenticated"}',true);
select is((select user_id from public.find_direct_message_recipient('msg_recipient')), '30000000-0000-4000-8000-000000000012'::uuid, 'sender can find the intended recipient by exact handle');
select set_config('test.conversation_id', public.start_direct_conversation('30000000-0000-4000-8000-000000000012')::text, true);
select set_config('test.message_id', public.send_direct_message(current_setting('test.conversation_id')::uuid,'Hello securely')::text,true);

select is(public.start_direct_conversation('30000000-0000-4000-8000-000000000012'), current_setting('test.conversation_id')::uuid, 'repeated conversation request reuses the existing thread');

select is((select count(*)::integer from public.direct_messages where id=current_setting('test.message_id')::uuid),1,'sender can read the message they sent');
select is((select count(*)::integer from public.user_notifications where recipient_user_id='30000000-0000-4000-8000-000000000011' and source_table='direct_messages'),0,'sender does not receive a self-notification');

select set_config('request.jwt.claim.sub','30000000-0000-4000-8000-000000000012',true);
select set_config('request.jwt.claims','{"sub":"30000000-0000-4000-8000-000000000012","role":"authenticated"}',true);
select is((select count(*)::integer from public.direct_messages where id=current_setting('test.message_id')::uuid),1,'recipient can read the conversation message');
select is((select count(*)::integer from public.user_notifications where recipient_user_id='30000000-0000-4000-8000-000000000012' and source_table='direct_messages'),1,'recipient receives exactly one message notification');
select is((select count(*)::integer from public.user_notifications where recipient_user_id='30000000-0000-4000-8000-000000000012' and source_table='direct_messages' and metadata ? 'body'),0,'message body is not copied into notification metadata');

select set_config('request.jwt.claim.sub','30000000-0000-4000-8000-000000000013',true);
select set_config('request.jwt.claims','{"sub":"30000000-0000-4000-8000-000000000013","role":"authenticated"}',true);
select is((select count(*)::integer from public.direct_messages where id=current_setting('test.message_id')::uuid),0,'unrelated user cannot read the private message');
select throws_ok(
  $$select public.send_direct_message(current_setting('test.conversation_id')::uuid,'Intrusion attempt')$$,
  '42501',
  'Conversation access denied',
  'unrelated user cannot send into a conversation'
);

select set_config('request.jwt.claim.sub','30000000-0000-4000-8000-000000000012',true);
select set_config('request.jwt.claims','{"sub":"30000000-0000-4000-8000-000000000012","role":"authenticated"}',true);
update public.direct_conversation_participants
set last_read_at=now()
where conversation_id=current_setting('test.conversation_id')::uuid and user_id='30000000-0000-4000-8000-000000000012';
select is((select count(*)::integer from public.direct_conversation_participants where conversation_id=current_setting('test.conversation_id')::uuid and user_id='30000000-0000-4000-8000-000000000012' and last_read_at is not null),1,'recipient can update only their own read cursor');

reset role;
select * from finish();
rollback;
