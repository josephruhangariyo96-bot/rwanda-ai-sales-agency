-- Improve wallet RLS evaluation without changing access semantics.
-- Add a stable primary key to the marketplace quote rate-limit attempt log.
alter table public.marketplace_quote_access_attempts
  add column if not exists id uuid not null default gen_random_uuid();

alter table public.marketplace_quote_access_attempts
  add constraint marketplace_quote_access_attempts_pkey primary key (id);

drop policy if exists wallet_accounts_admin_read on public.wallet_accounts;
create policy wallet_accounts_admin_read
  on public.wallet_accounts for select to authenticated
  using (exists (
    select 1 from public.user_roles r
    where r.user_id = (select auth.uid()) and r.role::text = 'admin'
  ));

drop policy if exists wallet_accounts_select_own on public.wallet_accounts;
create policy wallet_accounts_select_own
  on public.wallet_accounts for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists wallet_ledger_admin_read on public.wallet_ledger;
create policy wallet_ledger_admin_read
  on public.wallet_ledger for select to authenticated
  using (exists (
    select 1 from public.user_roles r
    where r.user_id = (select auth.uid()) and r.role::text = 'admin'
  ));

drop policy if exists wallet_ledger_select_own on public.wallet_ledger;
create policy wallet_ledger_select_own
  on public.wallet_ledger for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists wallet_deposits_select_own on public.wallet_deposit_requests;
create policy wallet_deposits_select_own
  on public.wallet_deposit_requests for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.user_roles r
      where r.user_id = (select auth.uid()) and r.role::text = 'admin'
    )
  );

drop policy if exists wallet_withdrawals_select_own on public.wallet_withdrawal_requests;
create policy wallet_withdrawals_select_own
  on public.wallet_withdrawal_requests for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.user_roles r
      where r.user_id = (select auth.uid()) and r.role::text = 'admin'
    )
  );