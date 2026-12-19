-- Align Professional mining membership with the approved 30-day term.
-- This changes future membership terms only; existing member_memberships expiry dates are not modified.
update public.crypto_mining_membership_terms set duration_days = 30, updated_at = now() where plan_slug = 'mining_professional' and duration_days <> 30;
