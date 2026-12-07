-- Keep future tables created by the postgres migration role from inheriting
-- unnecessary TRUNCATE, TRIGGER, and REFERENCES privileges.
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE TRUNCATE, TRIGGER, REFERENCES ON TABLES FROM anon, authenticated;
