-- AI Market multi-vendor foundation.
-- This migration deliberately does not enable seller checkout or payouts:
-- those must be wired to the verified payment-review transaction before launch.

create table if not exists public.marketplace_sellers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete restrict,
  store_name text not null check (length(btrim(store_name)) between 2 and 120),
  store_slug text not null unique check (store_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text not null default '' check (length(description) <= 2000),
  contact_email text not null check (length(contact_email) <= 254),
  status text not null default 'pending' check (status in ('pending','approved','rejected','suspended')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.marketplace_seller_products (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.marketplace_sellers(id) on delete restrict,
  title text not null check (length(btrim(title)) between 3 and 160),
  description text not null check (length(btrim(description)) between 10 and 5000),
  price numeric(18,2) not null check (price > 0),
  currency text not null check (currency in ('RWF','USD','USDT')),
  image_url text,
  status text not null default 'draft' check (status in ('draft','active','archived','rejected')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.order_items
  add column if not exists seller_id uuid references public.marketplace_sellers(id) on delete restrict,
  add column if not exists product_id uuid references public.marketplace_seller_products(id) on delete restrict;

create table if not exists public.marketplace_seller_settlements (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.marketplace_order_payments(id) on delete restrict,
  order_id uuid not null references public.orders(id) on delete restrict,
  seller_id uuid not null references public.marketplace_sellers(id) on delete restrict,
  gross_amount numeric(18,2) not null check (gross_amount > 0),
  platform_fee_bps integer not null default 2000 check (platform_fee_bps = 2000),
  platform_fee_amount numeric(18,2) not null check (platform_fee_amount >= 0),
  seller_amount numeric(18,2) not null check (seller_amount >= 0),
  currency text not null check (currency in ('RWF','USD','USDT')),
  status text not null default 'pending' check (status in ('pending','paid','reversed')),
  payout_reference text,
  paid_by uuid references auth.users(id) on delete set null,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  constraint marketplace_seller_settlement_math
    check (platform_fee_amount = round(gross_amount * platform_fee_bps / 10000, 2)
       and seller_amount = gross_amount - platform_fee_amount),
  constraint marketplace_seller_settlement_payment_seller_unique unique (payment_id, seller_id)
);

create index if not exists marketplace_sellers_status_idx
  on public.marketplace_sellers(status, created_at desc);
create index if not exists marketplace_seller_products_seller_status_idx
  on public.marketplace_seller_products(seller_id, status, created_at desc);
create index if not exists order_items_seller_id_idx on public.order_items(seller_id);
create index if not exists order_items_product_id_idx on public.order_items(product_id);
create index if not exists marketplace_seller_settlements_seller_status_idx
  on public.marketplace_seller_settlements(seller_id, status, created_at desc);

alter table public.marketplace_sellers enable row level security;
alter table public.marketplace_seller_products enable row level security;
alter table public.marketplace_seller_settlements enable row level security;

drop policy if exists "Sellers can read own seller profile" on public.marketplace_sellers;
create policy "Sellers can read own seller profile"
  on public.marketplace_sellers for select to authenticated
  using (user_id = (select auth.uid()) or public.has_role((select auth.uid()), 'admin'::public.app_role));

drop policy if exists "Users can apply as sellers" on public.marketplace_sellers;
create policy "Users can apply as sellers"
  on public.marketplace_sellers for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'pending' and reviewed_by is null and reviewed_at is null);

drop policy if exists "Sellers can read own products" on public.marketplace_seller_products;
create policy "Sellers can read own products"
  on public.marketplace_seller_products for select to authenticated
  using (
    exists (select 1 from public.marketplace_sellers s
      where s.id = seller_id and s.user_id = (select auth.uid()))
    or public.has_role((select auth.uid()), 'admin'::public.app_role)
  );

drop policy if exists "Public can read active approved seller products" on public.marketplace_seller_products;
create policy "Public can read active approved seller products"
  on public.marketplace_seller_products for select to anon, authenticated
  using (
    status = 'active' and exists (
      select 1 from public.marketplace_sellers s
      where s.id = seller_id and s.status = 'approved'
    )
  );

drop policy if exists "Approved sellers can create own draft products" on public.marketplace_seller_products;
create policy "Approved sellers can create own draft products"
  on public.marketplace_seller_products for insert to authenticated
  with check (
    status = 'draft' and reviewed_by is null and reviewed_at is null
    and exists (select 1 from public.marketplace_sellers s
      where s.id = seller_id and s.user_id = (select auth.uid()) and s.status = 'approved')
  );

drop policy if exists "Approved sellers can update own draft products" on public.marketplace_seller_products;
create policy "Approved sellers can update own draft products"
  on public.marketplace_seller_products for update to authenticated
  using (
    status = 'draft'
    and exists (select 1 from public.marketplace_sellers s
      where s.id = seller_id and s.user_id = (select auth.uid()) and s.status = 'approved')
  )
  with check (
    status = 'draft' and reviewed_by is null and reviewed_at is null
    and exists (select 1 from public.marketplace_sellers s
      where s.id = seller_id and s.user_id = (select auth.uid()) and s.status = 'approved')
  );

drop policy if exists "Admins can manage seller profiles" on public.marketplace_sellers;
create policy "Admins can manage seller profiles"
  on public.marketplace_sellers for all to authenticated
  using (public.has_role((select auth.uid()), 'admin'::public.app_role))
  with check (public.has_role((select auth.uid()), 'admin'::public.app_role));

drop policy if exists "Admins can manage seller products" on public.marketplace_seller_products;
create policy "Admins can manage seller products"
  on public.marketplace_seller_products for all to authenticated
  using (public.has_role((select auth.uid()), 'admin'::public.app_role))
  with check (public.has_role((select auth.uid()), 'admin'::public.app_role));

drop policy if exists "Sellers can read own settlements" on public.marketplace_seller_settlements;
create policy "Sellers can read own settlements"
  on public.marketplace_seller_settlements for select to authenticated
  using (
    exists (select 1 from public.marketplace_sellers s
      where s.id = seller_id and s.user_id = (select auth.uid()))
    or public.has_role((select auth.uid()), 'admin'::public.app_role)
  );

-- Settlement rows are append-only. Admins can read them through the
-- seller-read policy above, but cannot rewrite or delete financial history.
drop policy if exists "Admins can manage seller settlements" on public.marketplace_seller_settlements;
drop policy if exists "Admins can read seller settlements" on public.marketplace_seller_settlements;
create policy "Admins can read seller settlements"
  on public.marketplace_seller_settlements for select to authenticated
  using (public.has_role((select auth.uid()), 'admin'::public.app_role));

revoke all on public.marketplace_seller_settlements from anon, authenticated;
grant select on public.marketplace_seller_settlements to authenticated;

comment on table public.marketplace_seller_settlements is
  'Immutable-by-policy settlement ledger. Rows must only be created by the verified marketplace payment transaction; 20% platform / 80% seller math is constrained. Checkout and payout processing remain disabled until integrated and tested.';
