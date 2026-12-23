begin;
select plan(15);

insert into auth.users (id, aud, role, email, created_at, updated_at)
values
 ('30000000-0000-4000-8000-000000000001','authenticated','authenticated','msg-a@example.invalid',now(),now()),
 ('30000000-0000-4000-8000-000000000002','authenticated','authenticated','msg-b@example.invalid',now(),now()),
 ('30000000-0000-4000-8000-000000000003','authenticated','authenticated','msg-c@example.invalid',now(),now())
on conflict (id) do nothing;

select has_table('public','direct_conversations','direct conversations table exists');
select has_table('public','direct_conversation_participants','conversation participants table exists');
select has_table('public','direct_messages','direct messages table exists');
select ok((select relrowsecurity from pg_class where oid='public.direct_conversations'::regclass),'conversation RLS is enabled');
select ok((select relrowsecurity from pg_class where oid='public.direct_conversation_participants'::regclass),'participant RLS is enabled');
select ok((select relrowsecurity from pg_class where oid='public.direct_messages'::regclass),'message RLS is enabled');
select ok(not has_table_privilege('anon','public.direct_messages','SELECT,INSERT,UPDATE,DELETE'),'anonymous users have no message access');
select ok(not has_table_privilege('authenticated','public.direct_messages','INSERT,UPDATE,DELETE'),'clients cannot write messages directly');
select ok(has_function_privilege('authenticated','public.start_direct_conversation(uuid)','EXECUTE'),'authenticated users can start conversations through the guarded RPC');
select ok(position('dm-start:' in pg_get_functiondef('public.start_direct_conversation(uuid)'::regprocedure)) > 0,'conversation quota checks are serialized per sender across recipient pairs');
select ok(has_function_privilege('authenticated','public.find_direct_message_recipient(text)','EXECUTE'),'authenticated users can look up a member by handle through a scoped RPC');
select ok(not has_function_privilege('anon','public.find_direct_message_recipient(text)','EXECUTE'),'anonymous users cannot enumerate member handles');
select ok(has_function_privilege('authenticated','public.send_direct_message(uuid,text)','EXECUTE'),'authenticated users can send through the guarded RPC');
select ok(not has_function_privilege('anon','public.send_direct_message(uuid,text)','EXECUTE'),'anonymous users cannot send messages');
select ok(exists(select 1 from pg_trigger where tgname='direct_message_notification_event' and not tgisinternal),'message insert creates a notification event');

select * from finish();
rollback;
