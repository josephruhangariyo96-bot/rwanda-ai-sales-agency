-- Members may create and read their own withdrawal requests, but only admins may
-- change statuses or record payout transaction hashes.
drop policy if exists "Users manage own withdrawal records" on public.crypto_withdrawal_records;

create policy "Users read own withdrawal records"
on public.crypto_withdrawal_records
for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "Users create own withdrawal records"
on public.crypto_withdrawal_records
for insert
to authenticated
with check ((select auth.uid()) = user_id);

-- Keep administrator-only update policy as the sole update path.
