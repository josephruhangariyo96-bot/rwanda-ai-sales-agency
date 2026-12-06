-- Keep the desktop pairing registry server-only while allowing the backend service role
-- to execute the authenticated pairing lifecycle (create, approve, exchange, list, revoke).
grant select, insert, update on table public.crypto_devices to service_role;
grant select, insert, update on table public.crypto_device_pairing_challenges to service_role;
