-- Crypto Harvest Hub: optimize member activity/claim RLS and foreign-key lookups.
-- Keep the ownership and verified-opportunity checks intact while evaluating auth.uid() once per statement.

create index if not exists crypto_claims_participation_id_idx
  on public.crypto_opportunity_claims (participation_id);

create index if not exists crypto_claims_reviewed_by_idx
  on public.crypto_opportunity_claims (reviewed_by);

drop policy if exists "Members read own crypto participations"
  on public.crypto_opportunity_participations;
create policy "Members read own crypto participations"
  on public.crypto_opportunity_participations
  for select to authenticated
  using (
    (user_id = (select auth.uid()))
    or has_role((select auth.uid()), 'admin'::app_role)
  );

drop policy if exists "Members create own verified opportunity participation"
  on public.crypto_opportunity_participations;
create policy "Members create own verified opportunity participation"
  on public.crypto_opportunity_participations
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and activity_date = ((now() at time zone 'utc')::date)
    and exists (
      select 1
      from public.crypto_opportunities o
      where o.id = crypto_opportunity_participations.opportunity_id
        and o.verification_status = 'verified'
    )
  );

drop policy if exists "Members read own crypto reward claims"
  on public.crypto_opportunity_claims;
create policy "Members read own crypto reward claims"
  on public.crypto_opportunity_claims
  for select to authenticated
  using (
    (user_id = (select auth.uid()))
    or has_role((select auth.uid()), 'admin'::app_role)
  );

drop policy if exists "Members submit own crypto reward claims"
  on public.crypto_opportunity_claims;
create policy "Members submit own crypto reward claims"
  on public.crypto_opportunity_claims
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1
      from public.crypto_opportunity_participations p
      join public.crypto_opportunities o on o.id = p.opportunity_id
      where p.id = crypto_opportunity_claims.participation_id
        and p.user_id = (select auth.uid())
        and p.opportunity_id = crypto_opportunity_claims.opportunity_id
        and o.verification_status = 'verified'
    )
  );
