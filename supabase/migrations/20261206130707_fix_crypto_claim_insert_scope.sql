drop policy if exists "Members submit own crypto reward claims" on public.crypto_opportunity_claims;
create policy "Members submit own crypto reward claims"
  on public.crypto_opportunity_claims for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.crypto_opportunity_participations p
      join public.crypto_opportunities o on o.id = p.opportunity_id
      where p.id = participation_id
        and p.user_id = auth.uid()
        and p.opportunity_id = crypto_opportunity_claims.opportunity_id
        and o.verification_status = 'verified'
    )
  );
drop policy if exists "Members create own verified opportunity participation" on public.crypto_opportunity_participations;
create policy "Members create own verified opportunity participation"
  on public.crypto_opportunity_participations for insert to authenticated
  with check (
    user_id = auth.uid()
    and activity_date = (now() at time zone 'utc')::date
    and exists (
      select 1 from public.crypto_opportunities o
      where o.id = crypto_opportunity_participations.opportunity_id
        and o.verification_status = 'verified'
    )
  );