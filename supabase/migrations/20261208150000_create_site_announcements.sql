-- Owner-managed public announcements for the agency and its connected projects.
create table if not exists public.site_announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 3 and 160),
  body text not null check (char_length(btrim(body)) between 3 and 5000),
  severity text not null default 'info' check (severity in ('info', 'success', 'warning')),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  starts_at timestamptz,
  ends_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint site_announcements_valid_window check (ends_at is null or starts_at is null or ends_at > starts_at)
);

create index if not exists site_announcements_public_window_idx
  on public.site_announcements (status, starts_at desc, created_at desc);

alter table public.site_announcements enable row level security;

-- Anonymous visitors can only read announcements that are currently published.
drop policy if exists "Public can read active announcements" on public.site_announcements;
create policy "Public can read active announcements"
  on public.site_announcements for select to anon
  using (
    status = 'published'
    and (starts_at is null or starts_at <= now())
    and (ends_at is null or ends_at > now())
  );

-- Signed-in admins can read all announcements; other signed-in users only active ones.
drop policy if exists "Members can read active announcements or admins all" on public.site_announcements;
create policy "Members can read active announcements or admins all"
  on public.site_announcements for select to authenticated
  using (
    public.has_role((select auth.uid()), 'admin'::public.app_role)
    or (
      status = 'published'
      and (starts_at is null or starts_at <= now())
      and (ends_at is null or ends_at > now())
    )
  );

-- Keep write permissions separate from SELECT so the admin write policy does not
-- overlap with the read policy for every authenticated user.
drop policy if exists "Admins manage announcements" on public.site_announcements;
drop policy if exists "Admins insert announcements" on public.site_announcements;
create policy "Admins insert announcements"
  on public.site_announcements for insert to authenticated
  with check (public.has_role((select auth.uid()), 'admin'::public.app_role));

drop policy if exists "Admins update announcements" on public.site_announcements;
create policy "Admins update announcements"
  on public.site_announcements for update to authenticated
  using (public.has_role((select auth.uid()), 'admin'::public.app_role))
  with check (public.has_role((select auth.uid()), 'admin'::public.app_role));

drop policy if exists "Admins delete announcements" on public.site_announcements;
create policy "Admins delete announcements"
  on public.site_announcements for delete to authenticated
  using (public.has_role((select auth.uid()), 'admin'::public.app_role));

grant select on public.site_announcements to anon, authenticated;
grant insert, update, delete on public.site_announcements to authenticated;
