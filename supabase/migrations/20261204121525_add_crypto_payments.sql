ALTER TABLE public.payment_requests
  ADD COLUMN method text NOT NULL DEFAULT 'momo' CHECK (method IN ('momo','crypto')),
  ADD COLUMN crypto_network text,
  ADD COLUMN crypto_tx_hash text;
ALTER TABLE public.site_settings
  ADD COLUMN crypto_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN crypto_wallet_address text,
  ADD COLUMN crypto_asset text NOT NULL DEFAULT 'USDT',
  ADD COLUMN crypto_network text NOT NULL DEFAULT 'TRC20',
  ADD CONSTRAINT crypto_enabled_needs_wallet CHECK (NOT crypto_enabled OR crypto_wallet_address ~ '^T[1-9A-HJ-NP-Za-km-z]{33}$');
