-- RLS does not protect TRUNCATE. Application roles do not need table-level
-- TRUNCATE, TRIGGER, or REFERENCES privileges. Preserve normal DML grants.
REVOKE TRUNCATE, TRIGGER, REFERENCES
  ON ALL TABLES IN SCHEMA public
  FROM anon, authenticated;
