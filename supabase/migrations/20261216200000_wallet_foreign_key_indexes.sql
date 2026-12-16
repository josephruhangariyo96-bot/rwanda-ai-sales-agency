-- Add covering indexes for wallet foreign keys identified by Supabase advisors.
-- These indexes improve parent-row maintenance and common review/user lookups.
create index if not exists wallet_deposit_requests_reviewed_by_idx
  on public.wallet_deposit_requests (reviewed_by);
create index if not exists wallet_deposit_requests_user_id_idx
  on public.wallet_deposit_requests (user_id);
create index if not exists wallet_ledger_created_by_idx
  on public.wallet_ledger (created_by);
create index if not exists wallet_withdrawal_requests_ledger_debit_id_idx
  on public.wallet_withdrawal_requests (ledger_debit_id);
create index if not exists wallet_withdrawal_requests_reviewed_by_idx
  on public.wallet_withdrawal_requests (reviewed_by);
create index if not exists wallet_withdrawal_requests_user_id_idx
  on public.wallet_withdrawal_requests (user_id);
