drop policy if exists "Users read own referral attribution" on public.crypto_referral_attributions;
create policy "Users read own referral attribution"
on public.crypto_referral_attributions for select to authenticated
using ((select auth.uid()) = referred_user_id or (select auth.uid()) = referrer_user_id);
