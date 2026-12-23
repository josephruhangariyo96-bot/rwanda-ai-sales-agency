-- Cover the remaining single-column foreign keys introduced by private messaging.
-- These indexes support participant cleanup and sender-scoped message lookups.
create index if not exists direct_conversations_created_by_idx
  on public.direct_conversations (created_by);

create index if not exists direct_messages_sender_user_id_idx
  on public.direct_messages (sender_user_id);
