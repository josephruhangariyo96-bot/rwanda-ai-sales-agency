-- Private one-to-one member messaging. All writes are performed by
-- SECURITY DEFINER RPCs that bind the sender to auth.uid().
create table if not exists public.direct_conversations (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);

create table if not exists public.direct_conversation_participants (
  conversation_id uuid not null references public.direct_conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  last_read_at timestamptz,
  primary key (conversation_id, user_id)
);

create index if not exists direct_conversation_participants_user_idx
  on public.direct_conversation_participants (user_id, conversation_id);
create index if not exists direct_conversations_recent_idx
  on public.direct_conversations (last_message_at desc);

create table if not exists public.direct_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.direct_conversations(id) on delete cascade,
  sender_user_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  constraint direct_messages_body_length check (char_length(btrim(body)) between 1 and 4000)
);

create index if not exists direct_messages_conversation_created_idx
  on public.direct_messages (conversation_id, created_at desc);

alter table public.direct_conversations enable row level security;
alter table public.direct_conversation_participants enable row level security;
alter table public.direct_messages enable row level security;

revoke all on public.direct_conversations, public.direct_conversation_participants, public.direct_messages from public, anon, authenticated;
create or replace function public.is_direct_conversation_participant(p_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $fn$
  select exists (
    select 1 from public.direct_conversation_participants p
    where p.conversation_id = p_conversation_id
      and p.user_id = auth.uid()
  );
$fn$;
revoke all on function public.is_direct_conversation_participant(uuid) from public, anon;
grant execute on function public.is_direct_conversation_participant(uuid) to authenticated;

grant select on public.direct_conversations, public.direct_conversation_participants, public.direct_messages to authenticated;
grant update (last_read_at) on public.direct_conversation_participants to authenticated;
grant all on public.direct_conversations, public.direct_conversation_participants, public.direct_messages to service_role;

create policy "Participants read their conversations"
  on public.direct_conversations for select to authenticated
  using (public.is_direct_conversation_participant(id));

create policy "Participants read conversation membership"
  on public.direct_conversation_participants for select to authenticated
  using (public.is_direct_conversation_participant(conversation_id));

create policy "Participants update their own read cursor"
  on public.direct_conversation_participants for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Participants read messages"
  on public.direct_messages for select to authenticated
  using (public.is_direct_conversation_participant(conversation_id));



create or replace function public.list_direct_conversations()
returns table (
  id uuid,
  created_at timestamptz,
  last_message_at timestamptz,
  other_user_id uuid,
  other_name text,
  other_handle text
)
language sql
stable
security definer
set search_path = ''
as $
  select c.id, c.created_at, c.last_message_at, other_p.user_id,
         coalesce(nullif(btrim(profile.full_name), ''), '@' || profile.handle, 'Member'),
         profile.handle
  from public.direct_conversations c
  join public.direct_conversation_participants mine
    on mine.conversation_id = c.id and mine.user_id = auth.uid()
  join public.direct_conversation_participants other_p
    on other_p.conversation_id = c.id and other_p.user_id <> auth.uid()
  left join public.profiles profile on profile.id = other_p.user_id
  order by c.last_message_at desc
  limit 50;
$;

revoke all on function public.list_direct_conversations() from public, anon;
grant execute on function public.list_direct_conversations() to authenticated;

create or replace function public.find_direct_message_recipient(p_handle text)
returns table (user_id uuid, display_name text, handle text)
language plpgsql
stable
security definer
set search_path = ''
as $
declare
  v_requester uuid := auth.uid();
  v_handle text := lower(btrim(coalesce(p_handle, '')));
begin
  if v_requester is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if char_length(v_handle) < 3 or char_length(v_handle) > 32
     or v_handle !~ '^[a-z0-9_.-]+
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sender uuid := auth.uid();
  v_conversation_id uuid;
begin
  if v_sender is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_recipient_user_id is null or p_recipient_user_id = v_sender then
    raise exception 'Choose another valid member' using errcode = '22023';
  end if;
  if not exists (select 1 from auth.users u where u.id = p_recipient_user_id) then
    raise exception 'Member not found' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended(
      least(v_sender::text, p_recipient_user_id::text) || ':' ||
      greatest(v_sender::text, p_recipient_user_id::text),
      0
    )
  );

  select c.id into v_conversation_id
  from public.direct_conversations c
  where exists (
    select 1 from public.direct_conversation_participants p
    where p.conversation_id = c.id and p.user_id = v_sender
  )
  and exists (
    select 1 from public.direct_conversation_participants p
    where p.conversation_id = c.id and p.user_id = p_recipient_user_id
  )
  and (
    select count(*) from public.direct_conversation_participants p
    where p.conversation_id = c.id
  ) = 2
  order by c.created_at desc
  limit 1;

  if v_conversation_id is not null then
    return v_conversation_id;
  end if;

  if (select count(*) from public.direct_conversations c
      where c.created_by = v_sender and c.created_at > now() - interval '1 hour') >= 10 then
    raise exception 'Conversation rate limit reached' using errcode = '54000';
  end if;

  insert into public.direct_conversations (created_by)
  values (v_sender) returning id into v_conversation_id;

  insert into public.direct_conversation_participants (conversation_id, user_id)
  values (v_conversation_id, v_sender), (v_conversation_id, p_recipient_user_id);

  return v_conversation_id;
end;
$$;

create or replace function public.send_direct_message(p_conversation_id uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sender uuid := auth.uid();
  v_message_id uuid;
  v_body text := btrim(coalesce(p_body, ''));
begin
  if v_sender is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_conversation_id is null or char_length(v_body) not between 1 and 4000 then
    raise exception 'Message must contain 1 to 4000 characters' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.direct_conversation_participants p
    where p.conversation_id = p_conversation_id and p.user_id = v_sender
  ) then
    raise exception 'Conversation access denied' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('message:' || v_sender::text, 0));
  if (select count(*) from public.direct_messages m
      where m.sender_user_id = v_sender and m.created_at > now() - interval '1 hour') >= 30 then
    raise exception 'Message rate limit reached' using errcode = '54000';
  end if;

  insert into public.direct_messages (conversation_id, sender_user_id, body)
  values (p_conversation_id, v_sender, v_body)
  returning id into v_message_id;
  return v_message_id;
end;
$$;

revoke all on function public.start_direct_conversation(uuid) from public, anon;
revoke all on function public.send_direct_message(uuid, text) from public, anon;
grant execute on function public.start_direct_conversation(uuid) to authenticated;
grant execute on function public.send_direct_message(uuid, text) to authenticated;

create or replace function public.emit_direct_message_notifications()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_participant record;
begin
  update public.direct_conversations
  set last_message_at = new.created_at
  where id = new.conversation_id;

  for v_participant in
    select p.user_id
    from public.direct_conversation_participants p
    where p.conversation_id = new.conversation_id
      and p.user_id <> new.sender_user_id
  loop
    insert into public.user_notifications (
      recipient_user_id, actor_user_id, source_table, source_record_id,
      event_key, event_type, module_key, title_key, metadata
    ) values (
      v_participant.user_id, new.sender_user_id, 'direct_messages', new.id,
      'created', 'direct_messages.created', 'direct_messages',
      'notifications.new_message', jsonb_build_object('conversation_id', new.conversation_id)
    )
    on conflict (recipient_user_id, source_table, source_record_id, event_key) do nothing;
  end loop;
  return new;
end;
$$;

revoke all on function public.emit_direct_message_notifications() from public, anon, authenticated;
drop trigger if exists direct_message_notification_event on public.direct_messages;
create trigger direct_message_notification_event
  after insert on public.direct_messages
  for each row execute function public.emit_direct_message_notifications();

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'direct_messages'
    ) then
      alter publication supabase_realtime add table public.direct_messages;
    end if;
  end if;
end;
$$;
 then
    raise exception 'Enter a valid member handle' using errcode = '22023';
  end if;

  return query
  select p.id, coalesce(nullif(btrim(p.full_name), ''), '@' || p.handle), p.handle
  from public.profiles p
  where lower(p.handle) = v_handle
    and p.id <> v_requester
  limit 1;
end;
$;

revoke all on function public.find_direct_message_recipient(text) from public, anon;
grant execute on function public.find_direct_message_recipient(text) to authenticated;

create or replace function public.start_direct_conversation(p_recipient_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sender uuid := auth.uid();
  v_conversation_id uuid;
begin
  if v_sender is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_recipient_user_id is null or p_recipient_user_id = v_sender then
    raise exception 'Choose another valid member' using errcode = '22023';
  end if;
  if not exists (select 1 from auth.users u where u.id = p_recipient_user_id) then
    raise exception 'Member not found' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended(
      least(v_sender::text, p_recipient_user_id::text) || ':' ||
      greatest(v_sender::text, p_recipient_user_id::text),
      0
    )
  );

  select c.id into v_conversation_id
  from public.direct_conversations c
  where exists (
    select 1 from public.direct_conversation_participants p
    where p.conversation_id = c.id and p.user_id = v_sender
  )
  and exists (
    select 1 from public.direct_conversation_participants p
    where p.conversation_id = c.id and p.user_id = p_recipient_user_id
  )
  and (
    select count(*) from public.direct_conversation_participants p
    where p.conversation_id = c.id
  ) = 2
  order by c.created_at desc
  limit 1;

  if v_conversation_id is not null then
    return v_conversation_id;
  end if;

  if (select count(*) from public.direct_conversations c
      where c.created_by = v_sender and c.created_at > now() - interval '1 hour') >= 10 then
    raise exception 'Conversation rate limit reached' using errcode = '54000';
  end if;

  insert into public.direct_conversations (created_by)
  values (v_sender) returning id into v_conversation_id;

  insert into public.direct_conversation_participants (conversation_id, user_id)
  values (v_conversation_id, v_sender), (v_conversation_id, p_recipient_user_id);

  return v_conversation_id;
end;
$$;

create or replace function public.send_direct_message(p_conversation_id uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sender uuid := auth.uid();
  v_message_id uuid;
  v_body text := btrim(coalesce(p_body, ''));
begin
  if v_sender is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_conversation_id is null or char_length(v_body) not between 1 and 4000 then
    raise exception 'Message must contain 1 to 4000 characters' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.direct_conversation_participants p
    where p.conversation_id = p_conversation_id and p.user_id = v_sender
  ) then
    raise exception 'Conversation access denied' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('message:' || v_sender::text, 0));
  if (select count(*) from public.direct_messages m
      where m.sender_user_id = v_sender and m.created_at > now() - interval '1 hour') >= 30 then
    raise exception 'Message rate limit reached' using errcode = '54000';
  end if;

  insert into public.direct_messages (conversation_id, sender_user_id, body)
  values (p_conversation_id, v_sender, v_body)
  returning id into v_message_id;
  return v_message_id;
end;
$$;

revoke all on function public.start_direct_conversation(uuid) from public, anon;
revoke all on function public.send_direct_message(uuid, text) from public, anon;
grant execute on function public.start_direct_conversation(uuid) to authenticated;
grant execute on function public.send_direct_message(uuid, text) to authenticated;

create or replace function public.emit_direct_message_notifications()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_participant record;
begin
  update public.direct_conversations
  set last_message_at = new.created_at
  where id = new.conversation_id;

  for v_participant in
    select p.user_id
    from public.direct_conversation_participants p
    where p.conversation_id = new.conversation_id
      and p.user_id <> new.sender_user_id
  loop
    insert into public.user_notifications (
      recipient_user_id, actor_user_id, source_table, source_record_id,
      event_key, event_type, module_key, title_key, metadata
    ) values (
      v_participant.user_id, new.sender_user_id, 'direct_messages', new.id,
      'created', 'direct_messages.created', 'direct_messages',
      'notifications.new_message', jsonb_build_object('conversation_id', new.conversation_id)
    )
    on conflict (recipient_user_id, source_table, source_record_id, event_key) do nothing;
  end loop;
  return new;
end;
$$;

revoke all on function public.emit_direct_message_notifications() from public, anon, authenticated;
drop trigger if exists direct_message_notification_event on public.direct_messages;
create trigger direct_message_notification_event
  after insert on public.direct_messages
  for each row execute function public.emit_direct_message_notifications();

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'direct_messages'
    ) then
      alter publication supabase_realtime add table public.direct_messages;
    end if;
  end if;
end;
$$;
