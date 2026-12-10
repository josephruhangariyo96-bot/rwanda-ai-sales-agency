-- Manual payment proof and administrator verification for mining contract purchases.
-- No automatic deposits, wallet credits, or mining rewards are created by this migration.

create table public.crypto_mining_contract_payments (
  id uuid primary key default gen_random_uuid(),
  purchase_request_id uuid not null unique references public.crypto_mining_purchase_requests(id),
  user_id uuid not null references auth.users(id),
  amount_usd numeric(18,2) not null check (amount_usd > 0),
  method text not null check (method in ('momo','crypto')),
  crypto_network text,
  payer_momo_number text,
  transaction_reference text,
  tx_hash text,
  payment_evidence_url text check (payment_evidence_url is null or payment_evidence_url ~ '^https://'),
  status text not null default 'submitted' check (status in ('submitted','verified','rejected')),
  admin_note text check (admin_note is null or char_length(admin_note) <= 2000),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  submitted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint crypto_mining_payment_method_fields check (
    (method = 'momo'
      and payer_momo_number is not null
      and char_length(btrim(payer_momo_number)) between 8 and 32
      and transaction_reference is not null
      and char_length(btrim(transaction_reference)) between 6 and 200
      and crypto_network is null and tx_hash is null)
    or
    (method = 'crypto'
      and crypto_network = 'TRC20'
      and tx_hash is not null
      and char_length(btrim(tx_hash)) between 20 and 200
      and payer_momo_number is null and transaction_reference is null)
  ),
  constraint crypto_mining_payment_review_consistency check (
    (status = 'submitted' and reviewed_by is null and reviewed_at is null)
    or (status in ('verified','rejected') and reviewed_by is not null and reviewed_at is not null)
  )
);

create index crypto_mining_payments_user_created_idx
  on public.crypto_mining_contract_payments (user_id, created_at desc);

create table public.crypto_mining_payment_audit (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.crypto_mining_contract_payments(id),
  actor_user_id uuid not null references auth.users(id),
  previous_status text not null,
  new_status text not null,
  admin_note text,
  created_at timestamptz not null default now()
);

alter table public.crypto_mining_contract_payments enable row level security;
alter table public.crypto_mining_payment_audit enable row level security;

create policy "Members submit own approved mining contract payment proof"
on public.crypto_mining_contract_payments for insert to authenticated
with check (
  user_id = (select auth.uid())
  and status = 'submitted'
  and reviewed_by is null
  and reviewed_at is null
  and admin_note is null
  and exists (
    select 1
    from public.crypto_mining_purchase_requests r
    where r.id = purchase_request_id
      and r.user_id = (select auth.uid())
      and r.status = 'approved'
      and r.quoted_amount_usd = amount_usd
  )
);

create policy "Members and admins read permitted mining payment proofs"
on public.crypto_mining_contract_payments for select to authenticated
using (
  user_id = (select auth.uid())
  or public.has_role((select auth.uid()), 'admin'::public.app_role)
);

create policy "Admins verify or reject mining payment proofs"
on public.crypto_mining_contract_payments for update to authenticated
using (public.has_role((select auth.uid()), 'admin'::public.app_role))
with check (
  public.has_role((select auth.uid()), 'admin'::public.app_role)
  and reviewed_by = (select auth.uid())
  and reviewed_at is not null
);

create policy "Admins read mining payment audit"
on public.crypto_mining_payment_audit for select to authenticated
using (public.has_role((select auth.uid()), 'admin'::public.app_role));

create policy "Admins write mining payment audit"
on public.crypto_mining_payment_audit for insert to authenticated
with check (
  public.has_role((select auth.uid()), 'admin'::public.app_role)
  and actor_user_id = (select auth.uid())
);

grant insert on public.crypto_mining_platform_revenue to authenticated;

create policy "Admins record revenue from verified mining payments"
on public.crypto_mining_platform_revenue for insert to authenticated
with check (
  public.has_role((select auth.uid()), 'admin'::public.app_role)
  and exists (
    select 1
    from public.crypto_mining_contract_payments p
    where p.purchase_request_id = crypto_mining_platform_revenue.purchase_request_id
      and p.status = 'verified'
      and p.amount_usd = crypto_mining_platform_revenue.gross_received_usd
      and (case when p.method = 'crypto' then p.tx_hash else p.transaction_reference end)
          = crypto_mining_platform_revenue.payment_reference
  )
);

create or replace function public.audit_crypto_mining_payment_review()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  request_fee_bps integer;
begin
  if new.status is distinct from old.status then
    if not public.has_role((select auth.uid()), 'admin'::public.app_role) then
      raise exception 'Only administrators may review mining payment proofs';
    end if;
    if old.status <> 'submitted'
      or new.reviewed_by is distinct from (select auth.uid())
      or new.reviewed_at is null then
      raise exception 'A submitted payment requires one administrator review';
    end if;

    insert into public.crypto_mining_payment_audit
      (payment_id, actor_user_id, previous_status, new_status, admin_note)
    values
      (new.id, (select auth.uid()), old.status, new.status, new.admin_note);

    if new.status = 'verified' then
      select platform_fee_bps_snapshot into request_fee_bps
      from public.crypto_mining_purchase_requests
      where id = new.purchase_request_id;

      insert into public.crypto_mining_platform_revenue (
        purchase_request_id,
        payment_reference,
        gross_received_usd,
        platform_fee_bps,
        platform_revenue_usd,
        provider_settlement_usd,
        payment_evidence_url,
        confirmed_at
      )
      values (
        new.purchase_request_id,
        case when new.method = 'crypto' then new.tx_hash else new.transaction_reference end,
        new.amount_usd,
        coalesce(request_fee_bps, 0),
        round(new.amount_usd * coalesce(request_fee_bps, 0) / 10000.0, 2),
        new.amount_usd - round(new.amount_usd * coalesce(request_fee_bps, 0) / 10000.0, 2),
        new.payment_evidence_url,
        now()
      );
    end if;
  end if;
  return new;
end;
$$;

create trigger crypto_mining_payment_review_audit
before update on public.crypto_mining_contract_payments
for each row execute function public.audit_crypto_mining_payment_review();

comment on table public.crypto_mining_contract_payments is
  'Member-submitted payment references for approved mining purchase requests; admin verification is manual.';
comment on table public.crypto_mining_payment_audit is
  'Audit trail for mining contract payment proof reviews.';
