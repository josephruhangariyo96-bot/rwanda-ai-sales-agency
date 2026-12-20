-- Persist AI World Studio generations per authenticated member.
create table if not exists public.ai_studio_generations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (char_length(kind) between 1 and 80),
  brief text not null check (char_length(brief) between 3 and 3000),
  audience text not null default 'general customers',
  tone text not null,
  language text not null check (language in ('English','French','Kinyarwanda')),
  content text not null check (char_length(content) between 1 and 20000),
  created_at timestamptz not null default now()
);
create index if not exists ai_studio_generations_user_created_idx
  on public.ai_studio_generations(user_id, created_at desc);
alter table public.ai_studio_generations enable row level security;
grant select, insert, delete on public.ai_studio_generations to authenticated;
grant all on public.ai_studio_generations to service_role;
drop policy if exists "Members read own AI generations" on public.ai_studio_generations;
create policy "Members read own AI generations"
  on public.ai_studio_generations for select to authenticated
  using (user_id = auth.uid());
drop policy if exists "Members save own AI generations" on public.ai_studio_generations;
create policy "Members save own AI generations"
  on public.ai_studio_generations for insert to authenticated
  with check (user_id = auth.uid());
drop policy if exists "Members delete own AI generations" on public.ai_studio_generations;
create policy "Members delete own AI generations"
  on public.ai_studio_generations for delete to authenticated
  using (user_id = auth.uid());
