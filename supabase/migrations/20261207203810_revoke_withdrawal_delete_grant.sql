-- Withdrawal records are financial audit records; members and admins must
-- not delete them through direct table access.
REVOKE DELETE ON TABLE public.crypto_withdrawal_records FROM authenticated;
