-- Consolidate duplicate permissive SELECT policies without changing visibility.
-- Crypto device: owner OR admin.
drop policy if exists "Admins read all crypto devices" on public.crypto_devices;
drop policy if exists "Users can view their own crypto devices" on public.crypto_devices;
create policy crypto_devices_owner_or_admin_select
  on public.crypto_devices for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.has_role((select auth.uid()), 'admin'::public.app_role)
  );

-- Existing member policies on claims and participations already include admin visibility.
-- Remove the separate admin policies to avoid evaluating duplicate permissive policies.
drop policy if exists "Admins read all crypto opportunity claims" on public.crypto_opportunity_claims;
drop policy if exists "Admins read all crypto opportunity participations" on public.crypto_opportunity_participations;

-- Referral attribution: referred user, referrer, or admin.
drop policy if exists "Admins read all crypto referral attributions" on public.crypto_referral_attributions;
drop policy if exists "Users read own referral attribution" on public.crypto_referral_attributions;
create policy crypto_referral_attributions_participants_or_admin_select
  on public.crypto_referral_attributions for select to authenticated
  using (
    referred_user_id = (select auth.uid())
    or referrer_user_id = (select auth.uid())
    or public.has_role((select auth.uid()), 'admin'::public.app_role)
  );

-- Referral code: owner or admin.
drop policy if exists "Admins read all crypto referral codes" on public.crypto_referral_codes;
drop policy if exists "Users read own referral code" on public.crypto_referral_codes;
create policy crypto_referral_codes_owner_or_admin_select
  on public.crypto_referral_codes for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.has_role((select auth.uid()), 'admin'::public.app_role)
  );

-- Wallet account: owner or admin.
drop policy if exists wallet_accounts_admin_read on public.wallet_accounts;
drop policy if exists wallet_accounts_select_own on public.wallet_accounts;
create policy wallet_accounts_owner_or_admin_select
  on public.wallet_accounts for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.user_roles r
      where r.user_id = (select auth.uid()) and r.role::text = 'admin'
    )
  );

-- Wallet ledger: owner or admin.
drop policy if exists wallet_ledger_admin_read on public.wallet_ledger;
drop policy if exists wallet_ledger_select_own on public.wallet_ledger;
create policy wallet_ledger_owner_or_admin_select
  on public.wallet_ledger for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.user_roles r
      where r.user_id = (select auth.uid()) and r.role::text = 'admin'
    )
  );