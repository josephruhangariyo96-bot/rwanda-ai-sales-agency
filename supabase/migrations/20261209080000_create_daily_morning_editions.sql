-- Persisted, source-linked Rwanda Daily Morning editions.
create table if not exists public.daily_morning_editions (
  id uuid primary key default gen_random_uuid(),
  edition_date date not null,
  language text not null default 'rw' check (language in ('rw', 'en', 'fr')),
  title text not null check (length(btrim(title)) between 1 and 240),
  summary text not null default '' check (length(summary) <= 5000),
  content jsonb not null default '[]'::jsonb check (jsonb_typeof(content) = 'array'),
  source_urls text[] not null default '{}',
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_by uuid references auth.users(id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (edition_date, language),
  constraint daily_morning_published_timestamp check (status <> 'published' or published_at is not null),
  constraint daily_morning_source_urls_limit check (cardinality(source_urls) <= 100)
);
create index if not exists daily_morning_editions_public_date_idx
  on public.daily_morning_editions (edition_date desc) where status = 'published';
alter table public.daily_morning_editions enable row level security;
revoke all on table public.daily_morning_editions from anon, authenticated;
grant select on table public.daily_morning_editions to anon, authenticated;
grant insert, update, delete on table public.daily_morning_editions to authenticated;
drop policy if exists "Anyone can read published daily editions" on public.daily_morning_editions;
create policy "Anyone can read published daily editions"
  on public.daily_morning_editions for select to anon, authenticated using (status = 'published');
drop policy if exists "Only admins can manage daily editions" on public.daily_morning_editions;
create policy "Only admins can manage daily editions"
  on public.daily_morning_editions for all to authenticated
  using (exists (select 1 from public.user_roles ur where ur.user_id = (select auth.uid()) and ur.role = 'admin'::public.app_role))
  with check (exists (select 1 from public.user_roles ur where ur.user_id = (select auth.uid()) and ur.role = 'admin'::public.app_role));
comment on table public.daily_morning_editions is 'Admin-managed daily editorial editions; public users can read published editions only.';
