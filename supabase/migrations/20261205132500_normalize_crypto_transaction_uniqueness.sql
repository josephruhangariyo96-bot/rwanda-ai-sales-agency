-- Prevent case-variant or whitespace-variant submissions of the same TRON transaction hash.
create unique index if not exists payment_requests_crypto_tx_hash_normalized_unique
  on public.payment_requests (lower(btrim(crypto_tx_hash)))
  where crypto_tx_hash is not null and btrim(crypto_tx_hash) <> '';
