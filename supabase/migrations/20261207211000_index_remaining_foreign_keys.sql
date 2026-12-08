-- Add indexes for the three foreign-key columns confirmed missing by the
-- production schema inspection on 2026-12-08.
-- These indexes improve joins and parent-row delete/update checks.
create index if not exists crypto_device_pairing_challenges_device_id_idx
  on public.crypto_device_pairing_challenges (device_id);

create index if not exists payment_request_audit_events_payment_request_id_idx
  on public.payment_request_audit_events (payment_request_id);

create index if not exists payment_request_audit_events_actor_user_id_idx
  on public.payment_request_audit_events (actor_user_id);
