-- Canonical, replayable AI Market seller schema.
-- The production database already has these objects from earlier manual setup;
-- IF NOT EXISTS makes this migration safe there while fixing clean DB replay.

create table if not exists public.marketplace_sellers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  store_name text not null,
  store_slug text not null,
  description text not null default '',
  contact_email text not null,
  status text not null default 'pending',
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint marketplace_sellers_status_check
    check (status in ('pending','approved','rejected','suspended')),
  constraint marketplace_sellers_store_name_check
    check (length(btrim(store_name)) between 2 and 120),
  constraint marketplace_sellers_store_slug_check
    check (store_slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  constraint marketplace_sellers_contact_email_check
    check (length(contact_email) between 3 and 254)
);

create unique index if not exists marketplace_sellers_user_id_uidx
  on public.marketplace_sellers(user_id);
create unique index if not exists marketplace_sellers_store_slug_uidx
  on public.marketplace_sellers(store_slug);

create table if not exists public.marketplace_seller_products (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.marketplace_sellers(id) on delete restrict,
  title text not null,
  description text not null,
  price numeric not null,
  currency text not null,
  image_url text,
  status text not null default 'draft',
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint marketplace_seller_products_title_check
    check (length(btrim(title)) between 3 and 160),
  constraint marketplace_seller_products_description_check
    check (length(btrim(description)) between 10 and 5000),
  constraint marketplace_seller_products_price_check check (price > 0),
  constraint marketplace_seller_products_currency_check
    check (currency in ('RWF','USD','USDT')),
  constraint marketplace_seller_products_status_check
    check (status in ('draft','active','archived','rejected'))
);

create index if not exists marketplace_seller_products_seller_status_idx
  on public.marketplace_seller_products(seller_id,status);

create table if not exists public.marketplace_seller_settlements (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.marketplace_order_payments(id) on delete restrict,
  order_id uuid not null references public.orders(id) on delete restrict,
  seller_id uuid not null references public.marketplace_sellers(id) on delete restrict,
  gross_amount numeric not null,
  platform_fee_bps integer not null default 2000,
  platform_fee_amount numeric not null,
  seller_amount numeric not null,
  currency text not null,
  status text not null default 'pending',
  payout_reference text,
  paid_by uuid references auth.users(id) on delete set null,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  constraint marketplace_seller_settlement_payment_seller_unique unique(payment_id,seller_id),
  constraint marketplace_seller_settlements_gross_amount_check check(gross_amount > 0),
  constraint marketplace_seller_settlements_platform_fee_bps_check check(platform_fee_bps = 2000),
  constraint marketplace_seller_settlements_platform_fee_amount_check check(platform_fee_amount >= 0),
  constraint marketplace_seller_settlements_seller_amount_check check(seller_amount >= 0),
  constraint marketplace_seller_settlements_currency_check check(currency in ('RWF','USD','USDT')),
  constraint marketplace_seller_settlements_status_check check(status in ('pending','paid','reversed')),
  constraint marketplace_seller_settlement_math check (
    platform_fee_amount = round(gross_amount * platform_fee_bps::numeric / 10000, 2)
    and seller_amount = gross_amount - platform_fee_amount
  )
);

create index if not exists marketplace_seller_settlements_seller_status_idx
  on public.marketplace_seller_settlements(seller_id,status);

-- Keep six decimal places available for USDT product prices and settlements.
-- RWF/USD precision is still enforced by the settlement checks in the next
-- migration and by the verified-revenue/payment constraints.
alter table public.marketplace_seller_products
  alter column price type numeric(30,6) using price::numeric(30,6);

alter table public.marketplace_seller_settlements
  alter column gross_amount type numeric(30,6) using gross_amount::numeric(30,6),
  alter column platform_fee_amount type numeric(30,6) using platform_fee_amount::numeric(30,6),
  alter column seller_amount type numeric(30,6) using seller_amount::numeric(30,6);

alter table public.marketplace_sellers enable row level security;
alter table public.marketplace_seller_products enable row level security;
alter table public.marketplace_seller_settlements enable row level security;

drop policy if exists "Sellers can read own seller profile" on public.marketplace_sellers;
create policy "Sellers can read own seller profile" on public.marketplace_sellers
for select to authenticated
using (user_id = (select auth.uid()) or public.has_role((select auth.uid()), 'admin'::public.app_role));

drop policy if exists "Users can apply as sellers" on public.marketplace_sellers;
create policy "Users can apply as sellers" on public.marketplace_sellers
for insert to authenticated
with check (
  user_id = (select auth.uid()) and status = 'pending'
  and reviewed_by is null and reviewed_at is null
);

drop policy if exists "Admins can manage seller profiles" on public.marketplace_sellers;
create policy "Admins can manage seller profiles" on public.marketplace_sellers
for all to authenticated
using (public.has_role((select auth.uid()), 'admin'::public.app_role))
with check (public.has_role((select auth.uid()), 'admin'::public.app_role));

drop policy if exists "Public can read active approved seller products" on public.marketplace_seller_products;
create policy "Public can read active approved seller products" on public.marketplace_seller_products
for select to anon, authenticated
using (
  status = 'active' and exists (
    select 1 from public.marketplace_sellers s
    where s.id = marketplace_seller_products.seller_id and s.status = 'approved'
  )
);

drop policy if exists "Sellers can read own products" on public.marketplace_seller_products;
create policy "Sellers can read own products" on public.marketplace_seller_products
for select to authenticated
using (
  exists (select 1 from public.marketplace_sellers s
    where s.id = marketplace_seller_products.seller_id and s.user_id = (select auth.uid()))
  or public.has_role((select auth.uid()), 'admin'::public.app_role)
);

drop policy if exists "Approved sellers can create own draft products" on public.marketplace_seller_products;
create policy "Approved sellers can create own draft products" on public.marketplace_seller_products
for insert to authenticated
with check (
  status = 'draft' and reviewed_by is null and reviewed_at is null
  and exists (select 1 from public.marketplace_sellers s
    where s.id = marketplace_seller_products.seller_id
      and s.user_id = (select auth.uid()) and s.status = 'approved')
);

drop policy if exists "Approved sellers can update own draft products" on public.marketplace_seller_products;
create policy "Approved sellers can update own draft products" on public.marketplace_seller_products
for update to authenticated
using (
  status = 'draft' and exists (select 1 from public.marketplace_sellers s
    where s.id = marketplace_seller_products.seller_id
      and s.user_id = (select auth.uid()) and s.status = 'approved')
)
with check (
  status = 'draft' and reviewed_by is null and reviewed_at is null
  and exists (select 1 from public.marketplace_sellers s
    where s.id = marketplace_seller_products.seller_id
      and s.user_id = (select auth.uid()) and s.status = 'approved')
);

drop policy if exists "Admins can manage seller products" on public.marketplace_seller_products;
create policy "Admins can manage seller products" on public.marketplace_seller_products
for all to authenticated
using (public.has_role((select auth.uid()), 'admin'::public.app_role))
with check (public.has_role((select auth.uid()), 'admin'::public.app_role));

drop policy if exists "Sellers can read own settlements" on public.marketplace_seller_settlements;
create policy "Sellers can read own settlements" on public.marketplace_seller_settlements
for select to authenticated
using (
  exists (select 1 from public.marketplace_sellers s
    where s.id = marketplace_seller_settlements.seller_id and s.user_id = (select auth.uid()))
  or public.has_role((select auth.uid()), 'admin'::public.app_role)
);

drop policy if exists "Admins can manage seller settlements" on public.marketplace_seller_settlements;
create policy "Admins can manage seller settlements" on public.marketplace_seller_settlements
for all to authenticated
using (public.has_role((select auth.uid()), 'admin'::public.app_role))
with check (public.has_role((select auth.uid()), 'admin'::public.app_role));

grant select on public.marketplace_seller_products to anon, authenticated;
grant select, insert on public.marketplace_sellers to authenticated;
grant select, insert, update on public.marketplace_seller_products to authenticated;
grant select on public.marketplace_seller_settlements to authenticated;
