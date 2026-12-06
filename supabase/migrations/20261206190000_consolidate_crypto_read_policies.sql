-- Consolidate overlapping read policies for crypto opportunities and referral commissions.
-- Preserve public access only to verified opportunities and keep all writes admin-only.
drop policy if exists "Admins manage crypto opportunities" on public.crypto_opportunities;
drop policy if exists "Public can read verified crypto opportunities" on public.crypto_opportunities;
create policy "Public and admins read crypto opportunities"
  on public.crypto_opportunities
  for select to public
  using (
    verification_status = 'verified'
    or public.has_role((select auth.uid()), 'admin'::public.app_role)
  );
create policy "Admins insert crypto opportunities"
  on public.crypto_opportunities
  for insert to authenticated
  with check (public.has_role((select auth.uid()), 'admin'::public.app_role));
create policy "Admins update crypto opportunities"
  on public.crypto_opportunities
  for update to authenticated
  using (public.has_role((select auth.uid()), 'admin'::public.app_role))
  with check (public.has_role((select auth.uid()), 'admin'::public.app_role));
create policy "Admins delete crypto opportunities"
  on public.crypto_opportunities
  for delete to authenticated
  using (public.has_role((select auth.uid()), 'admin'::public.app_role));

drop policy if exists "Admins manage referral commissions" on public.crypto_referral_commissions;
drop policy if exists "Users read own referral commissions" on public.crypto_referral_commissions;
create policy "Members and admins read referral commissions"
  on public.crypto_referral_commissions
  for select to authenticated
  using (
    referrer_user_id = (select auth.uid())
    or public.has_role((select auth.uid()), 'admin'::public.app_role)
  );
create policy "Admins insert referral commissions"
  on public.crypto_referral_commissions
  for insert to authenticated
  with check (public.has_role((select auth.uid()), 'admin'::public.app_role));
create policy "Admins update referral commissions"
  on public.crypto_referral_commissions
  for update to authenticated
  using (public.has_role((select auth.uid()), 'admin'::public.app_role))
  with check (public.has_role((select auth.uid()), 'admin'::public.app_role));
create policy "Admins delete referral commissions"
  on public.crypto_referral_commissions
  for delete to authenticated
  using (public.has_role((select auth.uid()), 'admin'::public.app_role));
