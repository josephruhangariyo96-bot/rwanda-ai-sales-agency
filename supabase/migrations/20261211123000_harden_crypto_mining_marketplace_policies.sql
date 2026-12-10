-- Consolidate contract SELECT policies and index foreign-key columns.
drop policy if exists "Public read verified active mining contracts" on public.crypto_mining_contracts;
drop policy if exists "Admins manage mining contracts" on public.crypto_mining_contracts;

create policy "Public visitors read verified active mining contracts"
on public.crypto_mining_contracts for select to anon
using (status = 'verified' and is_active = true);

create policy "Members and admins read permitted mining contracts"
on public.crypto_mining_contracts for select to authenticated
using (
  (status = 'verified' and is_active = true)
  or public.has_role((select auth.uid()), 'admin'::public.app_role)
);

create policy "Admins create mining contracts"
on public.crypto_mining_contracts for insert to authenticated
with check (public.has_role((select auth.uid()), 'admin'::public.app_role));

create policy "Admins update mining contracts"
on public.crypto_mining_contracts for update to authenticated
using (public.has_role((select auth.uid()), 'admin'::public.app_role))
with check (public.has_role((select auth.uid()), 'admin'::public.app_role));

create policy "Admins delete mining contracts"
on public.crypto_mining_contracts for delete to authenticated
using (public.has_role((select auth.uid()), 'admin'::public.app_role));

create index if not exists crypto_mining_contracts_verified_by_idx
  on public.crypto_mining_contracts (verified_by);
create index if not exists crypto_mining_contracts_created_by_idx
  on public.crypto_mining_contracts (created_by);
create index if not exists crypto_mining_request_audit_request_idx
  on public.crypto_mining_request_audit (request_id);
create index if not exists crypto_mining_request_audit_actor_idx
  on public.crypto_mining_request_audit (actor_user_id);
create index if not exists crypto_mining_payments_reviewed_by_idx
  on public.crypto_mining_contract_payments (reviewed_by);
create index if not exists crypto_mining_payment_audit_payment_idx
  on public.crypto_mining_payment_audit (payment_id);
create index if not exists crypto_mining_payment_audit_actor_idx
  on public.crypto_mining_payment_audit (actor_user_id);
