-- Serialize per-sender conversation creation limits.
-- Without this sender-wide transaction lock, concurrent requests to different
-- recipients could each pass the 10/hour count before either insert commits.
create or replace function public.start_direct_conversation(
  p_recipient_user_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $fn$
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

  if not exists (
    select 1 from auth.users u where u.id = p_recipient_user_id
  ) then
    raise exception 'Member not found' using errcode = '22023';
  end if;

  -- Serialize this sender's quota check across different recipient pairs.
  -- The pair lock below still prevents duplicate A<->B threads.
  perform pg_advisory_xact_lock(
    hashtextextended('dm-start:' || v_sender::text, 0)
  );

  perform pg_advisory_xact_lock(
    hashtextextended(
      least(v_sender::text, p_recipient_user_id::text)
        || ':' ||
      greatest(v_sender::text, p_recipient_user_id::text),
      0
    )
  );

  select c.id
  into v_conversation_id
  from public.direct_conversations c
  where exists (
    select 1
    from public.direct_conversation_participants p
    where p.conversation_id = c.id
      and p.user_id = v_sender
  )
  and exists (
    select 1
    from public.direct_conversation_participants p
    where p.conversation_id = c.id
      and p.user_id = p_recipient_user_id
  )
  and (
    select count(*)
    from public.direct_conversation_participants p
    where p.conversation_id = c.id
  ) = 2
  order by c.created_at desc
  limit 1;

  if v_conversation_id is not null then
    return v_conversation_id;
  end if;

  if (
    select count(*)
    from public.direct_conversations c
    where c.created_by = v_sender
      and c.created_at > now() - interval '1 hour'
  ) >= 10 then
    raise exception 'Conversation rate limit reached' using errcode = '54000';
  end if;

  insert into public.direct_conversations (created_by)
  values (v_sender)
  returning id into v_conversation_id;

  insert into public.direct_conversation_participants (
    conversation_id,
    user_id
  )
  values
    (v_conversation_id, v_sender),
    (v_conversation_id, p_recipient_user_id);

  return v_conversation_id;
end;
$fn$;
