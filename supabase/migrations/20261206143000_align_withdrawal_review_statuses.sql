alter table public.crypto_withdrawal_records
  drop constraint if exists crypto_withdrawal_records_status_check;
alter table public.crypto_withdrawal_records
  add constraint crypto_withdrawal_records_status_check
  check (status = any (array['recorded','pending','confirmed','failed','reviewing','rejected','paid']::text[]));