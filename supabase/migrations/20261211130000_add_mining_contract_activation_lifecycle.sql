-- Add provider-confirmed contract activation lifecycle after payment verification.
alter table public.crypto_mining_purchase_requests
  add column provider_contract_reference text
    check (provider_contract_reference is null or char_length(btrim(provider_contract_reference)) between 3 and 200),
  add column activation_note text
    check (activation_note is null or char_length(activation_note) <= 2000),
  add column activated_at timestamptz,
  add column completed_at timestamptz;

alter table public.crypto_mining_purchase_requests
  drop constraint crypto_mining_purchase_requests_status_check,
  add constraint crypto_mining_purchase_requests_status_check
    check (status in ('pending_review','approved','rejected','cancelled','active','completed'));

alter table public.crypto_mining_purchase_requests
  drop constraint crypto_mining_review_consistency,
  add constraint crypto_mining_review_consistency check (
    (status = 'pending_review' and reviewed_at is null and reviewed_by is null)
    or
    (status in ('approved','rejected','cancelled') and reviewed_at is not null and reviewed_by is not null)
    or
    (status = 'active' and reviewed_at is not null and reviewed_by is not null
      and activated_at is not null and provider_contract_reference is not null)
    or
    (status = 'completed' and reviewed_at is not null and reviewed_by is not null
      and activated_at is not null and completed_at is not null
      and provider_contract_reference is not null)
  );

create index crypto_mining_requests_status_created_idx
  on public.crypto_mining_purchase_requests (status, created_at desc);

alter table public.crypto_mining_contract_payments
  drop constraint crypto_mining_payment_method_fields,
  add constraint crypto_mining_payment_method_fields check (
    (method = 'momo'
      and payer_momo_number is not null
      and char_length(btrim(payer_momo_number)) between 8 and 32
      and transaction_reference is not null
      and char_length(btrim(transaction_reference)) between 6 and 200
      and crypto_network is null and tx_hash is null)
    or
    (method = 'crypto'
      and crypto_network = 'TRC20'
      and tx_hash is not null
      and tx_hash ~ '^[A-Fa-f0-9]{64}$'
      and payer_momo_number is null and transaction_reference is null)
  );

comment on column public.crypto_mining_purchase_requests.provider_contract_reference is
  'Provider-issued contract or activation reference, recorded only after payment verification.';
comment on column public.crypto_mining_purchase_requests.activated_at is
  'Timestamp when the provider confirms the member contract is active.';
