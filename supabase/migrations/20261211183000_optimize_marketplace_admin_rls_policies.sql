-- Avoid per-row re-evaluation of auth helpers in marketplace admin RLS policies.
-- Authorization remains restricted to authenticated administrators.
drop policy if exists "Admins manage marketplace order payments"
  on public.marketplace_order_payments;

create policy "Admins manage marketplace order payments"
  on public.marketplace_order_payments
  for all
  to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'::public.app_role)))
  with check ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

drop policy if exists "Admins read marketplace platform revenue"
  on public.marketplace_platform_revenue;

create policy "Admins read marketplace platform revenue"
  on public.marketplace_platform_revenue
  for select
  to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
