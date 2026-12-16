-- Ensure administrators can inspect the complete mining operations surface.
-- Member access remains scoped to each member's own device and referral records.
-- This migration grants read-only visibility; mutations remain governed by
-- existing audited RPCs, admin policies, and server-side service-role functions.

drop policy if exists "Admins read all crypto devices" on public.crypto_devices;
create policy "Admins read all crypto devices"
  on public.crypto_devices
  for select
  to authenticated
  using (public.has_role((select auth.uid()), 'admin'::public.app_role));

drop policy if exists "Admins read all crypto referral attributions" on public.crypto_referral_attributions;
create policy "Admins read all crypto referral attributions"
  on public.crypto_referral_attributions
  for select
  to authenticated
  using (public.has_role((select auth.uid()), 'admin'::public.app_role));

drop policy if exists "Admins read all crypto referral codes" on public.crypto_referral_codes;
create policy "Admins read all crypto referral codes"
  on public.crypto_referral_codes
  for select
  to authenticated
  using (public.has_role((select auth.uid()), 'admin'::public.app_role));
