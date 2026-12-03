create type public.app_role as enum ('admin','user');
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role app_role not null,
  unique (user_id, role)
);
create index user_roles_user_id_idx on public.user_roles(user_id);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users read own roles" on public.user_roles for select to authenticated using (user_id = auth.uid());

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

-- Owner account becomes admin on signup (email confirmation still required to sign in)
create or replace function public.assign_owner_admin()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if lower(new.email) = 'josephruhangariyo96@gmail.com' then
    insert into public.user_roles(user_id, role) values (new.id, 'admin') on conflict do nothing;
  end if;
  return new;
end $$;
create trigger on_auth_user_created_assign_owner after insert on auth.users
for each row execute function public.assign_owner_admin();

create type public.lead_status as enum ('new','contacted','qualified','closed');
create type public.lead_kind as enum ('enquiry','brief');
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  kind lead_kind not null default 'enquiry',
  name text not null,
  email text not null,
  phone text,
  company text,
  country text,
  service text,
  budget text,
  timeline text,
  message text not null,
  language text not null default 'en',
  consent boolean not null default false,
  status lead_status not null default 'new',
  admin_notes text,
  ip_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index leads_created_at_idx on public.leads(created_at desc);
create index leads_status_idx on public.leads(status);
create index leads_ip_hash_idx on public.leads(ip_hash, created_at);
grant select, update, delete on public.leads to authenticated;
grant all on public.leads to service_role;
alter table public.leads enable row level security;
create policy "Admins read leads" on public.leads for select to authenticated using (public.has_role(auth.uid(),'admin'));
create policy "Admins update leads" on public.leads for update to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
create policy "Admins delete leads" on public.leads for delete to authenticated using (public.has_role(auth.uid(),'admin'));

create type public.payment_status as enum ('awaiting_payment','submitted','verified','rejected');
create table public.payment_requests (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  name text not null,
  email text not null,
  phone text,
  plan text not null,
  amount_usd numeric(10,2) not null,
  payer_momo_number text,
  momo_transaction_id text,
  status payment_status not null default 'awaiting_payment',
  admin_notes text,
  verified_at timestamptz,
  verified_by uuid,
  ip_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payment_requests_created_idx on public.payment_requests(created_at desc);
create index payment_requests_status_idx on public.payment_requests(status);
create index payment_requests_ip_idx on public.payment_requests(ip_hash, created_at);
grant select, update on public.payment_requests to authenticated;
grant all on public.payment_requests to service_role;
alter table public.payment_requests enable row level security;
create policy "Admins read payments" on public.payment_requests for select to authenticated using (public.has_role(auth.uid(),'admin'));
create policy "Admins update payments" on public.payment_requests for update to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

create table public.pricing_plans (
  slug text primary key,
  price_usd numeric(10,2) not null,
  billing text not null default 'one_time',
  sort_order int not null default 0,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);
grant select on public.pricing_plans to anon, authenticated;
grant update on public.pricing_plans to authenticated;
grant all on public.pricing_plans to service_role;
alter table public.pricing_plans enable row level security;
create policy "Anyone reads active plans" on public.pricing_plans for select to anon, authenticated using (active or public.has_role(auth.uid(),'admin'));
create policy "Admins update plans" on public.pricing_plans for update to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
insert into public.pricing_plans(slug, price_usd, billing, sort_order) values
 ('starter',25,'one_time',1),('professional',50,'one_time',2),('monthly',100,'monthly',3);

create table public.site_settings (
  id int primary key default 1 check (id = 1),
  momo_number text,
  momo_account_name text,
  usd_to_rwf_rate numeric(10,2),
  updated_at timestamptz not null default now()
);
grant select on public.site_settings to anon, authenticated;
grant update on public.site_settings to authenticated;
grant all on public.site_settings to service_role;
alter table public.site_settings enable row level security;
create policy "Anyone reads settings" on public.site_settings for select to anon, authenticated using (true);
create policy "Admins update settings" on public.site_settings for update to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
insert into public.site_settings(id) values (1);