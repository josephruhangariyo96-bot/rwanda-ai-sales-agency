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