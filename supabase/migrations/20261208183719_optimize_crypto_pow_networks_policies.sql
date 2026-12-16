-- Preserve the public read of verified networks and the full admin read,
-- while separating admin writes by command to avoid overlapping SELECT policies.

drop policy if exists "Crypto admins manage proof of work networks" on public.crypto_pow_networks;
drop policy if exists "Public can read verified proof of work networks" on public.crypto_pow_networks;

create policy "Read verified networks or all as admin"
on public.crypto_pow_networks
for select
to anon, authenticated
using (
  verification_status = 'verified_protocol'
  or (
    (select auth.uid()) is not null
    and public.has_role((select auth.uid()), 'admin'::public.app_role)
  )
);

drop policy if exists "Crypto admins insert proof of work networks" on public.crypto_pow_networks;
create policy "Crypto admins insert proof of work networks"
on public.crypto_pow_networks
for insert
to authenticated
with check (public.has_role((select auth.uid()), 'admin'::public.app_role));

drop policy if exists "Crypto admins update proof of work networks" on public.crypto_pow_networks;
create policy "Crypto admins update proof of work networks"
on public.crypto_pow_networks
for update
to authenticated
using (public.has_role((select auth.uid()), 'admin'::public.app_role))
with check (public.has_role((select auth.uid()), 'admin'::public.app_role));

drop policy if exists "Crypto admins delete proof of work networks" on public.crypto_pow_networks;
create policy "Crypto admins delete proof of work networks"
on public.crypto_pow_networks
for delete
to authenticated
using (public.has_role((select auth.uid()), 'admin'::public.app_role));
