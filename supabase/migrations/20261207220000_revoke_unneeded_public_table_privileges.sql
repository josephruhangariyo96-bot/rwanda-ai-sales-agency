-- Security hardening: RLS does not protect TRUNCATE, and application roles
-- do not need TRIGGER or REFERENCES privileges on application tables.
-- Preserve existing SELECT/INSERT/UPDATE/DELETE grants and service_role access.

REVOKE TRUNCATE, TRIGGER, REFERENCES
  ON ALL TABLES IN SCHEMA public
  FROM anon, authenticated;

-- Supabase migrations may create tables as either postgres or supabase_admin.
-- Prevent the same unnecessary privileges from being reintroduced on new tables.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE TRUNCATE, TRIGGER, REFERENCES ON TABLES FROM anon, authenticated;

ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public
  REVOKE TRUNCATE, TRIGGER, REFERENCES ON TABLES FROM anon, authenticated;
