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