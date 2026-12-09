create policy "Admins update withdrawal records"
on public.crypto_withdrawal_records
for update
to authenticated
using (public.has_role((select auth.uid()), 'admin'::public.app_role))
with check (public.has_role((select auth.uid()), 'admin'::public.app_role));
