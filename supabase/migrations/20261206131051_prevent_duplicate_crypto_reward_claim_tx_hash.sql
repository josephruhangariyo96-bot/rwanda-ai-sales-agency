create unique index if not exists crypto_opportunity_claims_transaction_hash_uidx
  on public.crypto_opportunity_claims(transaction_hash)
  where transaction_hash is not null and length(trim(transaction_hash)) > 0;