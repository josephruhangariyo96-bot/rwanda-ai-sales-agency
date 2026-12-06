-- Harden member-submitted withdrawals and consolidate read policies.
-- Member submissions are always queued for review; members cannot self-mark a payout as paid.
create or replace function public.enforce_crypto_withdrawal_submission()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is not null
     and not public.has_role(auth.uid(), 'admin'::public.app_role) then
    new.status := 'recorded';
    new.tx_hash := null;
    new.provider_reference := null;
    new.created_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_crypto_withdrawal_submission
  on public.crypto_withdrawal_records;
create trigger enforce_crypto_withdrawal_submission
before insert on public.crypto_withdrawal_records
for each row execute function public.enforce_crypto_withdrawal_submission();

drop policy if exists "Admins read withdrawal records"
  on public.crypto_withdrawal_records;
drop policy if exists "Users read own withdrawal records"
  on public.crypto_withdrawal_records;
create policy "Members and admins read withdrawal records"
  on public.crypto_withdrawal_records
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.has_role((select auth.uid()), 'admin'::public.app_role)
  );

drop policy if exists "Users manage own public wallet addresses"
  on public.crypto_wallet_addresses;
drop policy if exists "Admins read wallet addresses"
  on public.crypto_wallet_addresses;
create policy "Members and admins read wallet addresses"
  on public.crypto_wallet_addresses
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.has_role((select auth.uid()), 'admin'::public.app_role)
  );
create policy "Users add own public wallet addresses"
  on public.crypto_wallet_addresses
  for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "Users update own public wallet addresses"
  on public.crypto_wallet_addresses
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Users delete own public wallet addresses"
  on public.crypto_wallet_addresses
  for delete to authenticated
  using (user_id = (select auth.uid()));
