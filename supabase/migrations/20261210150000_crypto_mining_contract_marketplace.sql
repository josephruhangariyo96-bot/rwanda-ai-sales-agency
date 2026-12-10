-- Crypto mining contract marketplace foundation.
-- Adds verified offer records, member purchase requests and an admin audit trail.
-- No payment collection, contract activation, balance credit or payout is performed here.

create table public.crypto_mining_contracts (
  id uuid primary key default gen_random_uuid(),
  provider_name text not null check (char_length(btrim(provider_name)) between 2 and 160),
  title text not null check (char_length(btrim(title)) between 5 and 200),
  description text not null check (char_length(btrim(description)) between 20 and 5000),
  mining_asset text not null check (mining_asset ~ '^[A-Z0-9]{2,12}$'),
  network text not null check (char_length(btrim(network)) between 2 and 80),
  facility_country text not null check (char_length(btrim(facility_country)) between 2 and 100),
  facility_location text not null check (char_length(btrim(facility_location)) between 2 and 240),
  facility_evidence_url text check (facility_evidence_url is null or facility_evidence_url ~ '^https://'),
  electricity_source text not null check (char_length(btrim(electricity_source)) between 5 and 1000),
  electricity_evidence_url text check (electricity_evidence_url is null or electricity_evidence_url ~ '^https://'),
  hardware_details text not null check (char_length(btrim(hardware_details)) between 5 and 1500),
  hardware_evidence_url text check (hardware_evidence_url is null or hardware_evidence_url ~ '^https://'),
  hashrate_unit text not null check (hashrate_unit in ('TH/s','GH/s','MH/s')),
  min_units numeric(18,6) not null check (min_units > 0),
  max_units numeric(18,6) not null check (max_units >= min_units),
  price_per_unit_usd numeric(18,2) not null check (price_per_unit_usd > 0),
  -- Platform fee stays disabled (0 bps) until an explicit rate is approved and disclosed.
  platform_fee_bps integer not null default 0 check (platform_fee_bps between 0 and 2000),
  contract_months integer not null check (contract_months between 1 and 120),
  maintenance_fee_note text not null check (char_length(btrim(maintenance_fee_note)) between 2 and 1000),
  payout_terms text not null check (char_length(btrim(payout_terms)) between 10 and 3000),
  provider_terms_url text not null check (provider_terms_url ~ '^https://'),
  provider_identity_evidence_url text check (provider_identity_evidence_url is null or provider_identity_evidence_url ~ '^https://'),
  risk_disclosure text not null check (char_length(btrim(risk_disclosure)) between 20 and 3000),
  status text not null default 'draft' check (status in ('draft','pending_review','verified','rejected','paused')),
  is_active boolean not null default false,
  verification_notes text,
  verified_at timestamptz,
  verified_by uuid references auth.users(id),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint crypto_mining_verified_requires_reviewer check (
    status <> 'verified' or (
      verified_at is not null and verified_by is not null
      and facility_evidence_url is not null
      and electricity_evidence_url is not null
      and hardware_evidence_url is not null
      and provider_identity_evidence_url is not null
      and verification_notes is not null and char_length(btrim(verification_notes)) >= 20
    )
  ),
  constraint crypto_mining_active_only_verified check (
    not is_active or status = 'verified'
  )
);

create index crypto_mining_contracts_public_idx
  on public.crypto_mining_contracts (created_at desc)
  where status = 'verified' and is_active = true;

create table public.crypto_mining_purchase_requests (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default ('CMP-' || upper(encode(gen_random_bytes(6), 'hex'))),
  contract_id uuid not null references public.crypto_mining_contracts(id),
  user_id uuid not null references auth.users(id),
  requested_units numeric(18,6) not null check (requested_units > 0),
  quoted_amount_usd numeric(18,2) not null check (quoted_amount_usd > 0),
  platform_fee_bps_snapshot integer not null default 0 check (platform_fee_bps_snapshot between 0 and 2000),
  contract_title_snapshot text not null,
  provider_snapshot text not null,
  hashrate_unit_snapshot text not null,
  contract_months_snapshot integer not null check (contract_months_snapshot between 1 and 120),
  status text not null default 'pending_review'
    check (status in ('pending_review','approved','rejected','cancelled')),
  member_note text check (member_note is null or char_length(member_note) <= 1000),
  admin_note text check (admin_note is null or char_length(admin_note) <= 2000),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint crypto_mining_review_consistency check (
    (status = 'pending_review' and reviewed_at is null and reviewed_by is null)
    or (status in ('approved','rejected','cancelled') and reviewed_at is not null and reviewed_by is not null)
  )
);

create index crypto_mining_requests_user_created_idx
  on public.crypto_mining_purchase_requests (user_id, created_at desc);
create index crypto_mining_requests_contract_idx
  on public.crypto_mining_purchase_requests (contract_id, created_at desc);

create table public.crypto_mining_request_audit (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.crypto_mining_purchase_requests(id),
  actor_user_id uuid not null references auth.users(id),
  previous_status text not null,
  new_status text not null,
  admin_note text,
  created_at timestamptz not null default now()
);


-- Immutable owner-revenue ledger. Trusted server-side settlement code writes
-- a row only after a real payment has been independently confirmed.
create table public.crypto_mining_platform_revenue (
  id uuid primary key default gen_random_uuid(),
  purchase_request_id uuid not null unique references public.crypto_mining_purchase_requests(id),
  payment_reference text not null unique check (char_length(btrim(payment_reference)) between 6 and 200),
  gross_received_usd numeric(18,2) not null check (gross_received_usd > 0),
  platform_fee_bps integer not null check (platform_fee_bps between 0 and 2000),
  platform_revenue_usd numeric(18,2) not null check (
    platform_revenue_usd = round(gross_received_usd * platform_fee_bps / 10000.0, 2)
  ),
  provider_settlement_usd numeric(18,2) not null check (
    provider_settlement_usd = gross_received_usd - platform_revenue_usd
  ),
  payment_evidence_url text check (payment_evidence_url is null or payment_evidence_url ~ '^https://'),
  confirmed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index crypto_mining_platform_revenue_confirmed_idx
  on public.crypto_mining_platform_revenue (confirmed_at desc);

alter table public.crypto_mining_contracts enable row level security;
alter table public.crypto_mining_purchase_requests enable row level security;
alter table public.crypto_mining_request_audit enable row level security;
alter table public.crypto_mining_platform_revenue enable row level security;

-- Public visitors and signed-in members can only see offers that passed review.
create policy "Public read verified active mining contracts"
on public.crypto_mining_contracts for select to anon, authenticated
using (status = 'verified' and is_active = true);

create policy "Admins manage mining contracts"
on public.crypto_mining_contracts for all to authenticated
using (public.has_role((select auth.uid()), 'admin'::public.app_role))
with check (public.has_role((select auth.uid()), 'admin'::public.app_role));

-- Members may submit requests only for themselves and only against verified active offers.
create policy "Members create own mining purchase requests"
on public.crypto_mining_purchase_requests for insert to authenticated
with check (
  user_id = (select auth.uid())
  and status = 'pending_review'
  and reviewed_at is null
  and reviewed_by is null
  and admin_note is null
  and exists (
    select 1 from public.crypto_mining_contracts c
    where c.id = contract_id and c.status = 'verified' and c.is_active = true
      and requested_units between c.min_units and c.max_units
      and quoted_amount_usd = round(c.price_per_unit_usd * requested_units, 2)
      and platform_fee_bps_snapshot = c.platform_fee_bps
      and contract_title_snapshot = c.title
      and provider_snapshot = c.provider_name
      and hashrate_unit_snapshot = c.hashrate_unit
      and contract_months_snapshot = c.contract_months
  )
);

create policy "Members and admins read permitted mining requests"
on public.crypto_mining_purchase_requests for select to authenticated
using (
  user_id = (select auth.uid())
  or public.has_role((select auth.uid()), 'admin'::public.app_role)
);

create policy "Admins review mining purchase requests"
on public.crypto_mining_purchase_requests for update to authenticated
using (public.has_role((select auth.uid()), 'admin'::public.app_role))
with check (
  public.has_role((select auth.uid()), 'admin'::public.app_role)
  and reviewed_by = (select auth.uid())
  and reviewed_at is not null
);

create policy "Admins read mining platform revenue"
on public.crypto_mining_platform_revenue for select to authenticated
using (public.has_role((select auth.uid()), 'admin'::public.app_role));

create policy "Admins read mining request audit"
on public.crypto_mining_request_audit for select to authenticated
using (public.has_role((select auth.uid()), 'admin'::public.app_role));

create policy "Admins write mining request audit"
on public.crypto_mining_request_audit for insert to authenticated
with check (
  public.has_role((select auth.uid()), 'admin'::public.app_role)
  and actor_user_id = (select auth.uid())
);

grant select on public.crypto_mining_contracts to anon, authenticated;
grant insert, select, update, delete on public.crypto_mining_contracts to authenticated;
grant insert, select, update on public.crypto_mining_purchase_requests to authenticated;
grant select, insert on public.crypto_mining_request_audit to authenticated;
grant select on public.crypto_mining_platform_revenue to authenticated;
grant all on public.crypto_mining_platform_revenue to service_role;
grant all on public.crypto_mining_contracts to service_role;
grant all on public.crypto_mining_purchase_requests to service_role;
grant all on public.crypto_mining_request_audit to service_role;

create or replace function public.audit_crypto_mining_request_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    if not public.has_role((select auth.uid()), 'admin'::public.app_role) then
      raise exception 'Only administrators may change mining request status';
    end if;
    if new.reviewed_by is distinct from (select auth.uid()) or new.reviewed_at is null then
      raise exception 'A reviewer and review timestamp are required';
    end if;
    insert into public.crypto_mining_request_audit
      (request_id, actor_user_id, previous_status, new_status, admin_note)
    values
      (new.id, (select auth.uid()), old.status, new.status, new.admin_note);
  end if;
  new.updated_at = now();
  return new;
end;
$$;

create trigger crypto_mining_request_status_audit
before update on public.crypto_mining_purchase_requests
for each row execute function public.audit_crypto_mining_request_status();

create or replace function public.set_crypto_mining_contract_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger crypto_mining_contracts_updated_at
before update on public.crypto_mining_contracts
for each row execute function public.set_crypto_mining_contract_updated_at();

comment on table public.crypto_mining_contracts is
  'Admin-managed real-world mining contract offers. Only verified active offers are public.';
comment on table public.crypto_mining_purchase_requests is
  'Member requests for review only. No payment, contract activation, wallet credit or payout occurs here.';
comment on table public.crypto_mining_platform_revenue is
  'Immutable platform service-fee ledger. Entries represent verified receipts only; estimated revenue is never recorded.';
comment on table public.crypto_mining_request_audit is
  'Append-only audit records for administrator review status changes.';
