-- Enforce the append-only contract for verified member reward credits.
-- Corrections must be represented by a future, explicitly audited compensating entry;
-- existing reward credits must never be silently rewritten or removed.

create or replace function public.prevent_crypto_reward_ledger_mutation()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  raise exception 'crypto_reward_ledger is append-only; % is not permitted', tg_op
    using errcode = '55000';
end;
$$;

drop trigger if exists crypto_reward_ledger_no_row_mutation on public.crypto_reward_ledger;
create trigger crypto_reward_ledger_no_row_mutation
before update or delete on public.crypto_reward_ledger
for each row
execute function public.prevent_crypto_reward_ledger_mutation();

drop trigger if exists crypto_reward_ledger_no_truncate on public.crypto_reward_ledger;
create trigger crypto_reward_ledger_no_truncate
before truncate on public.crypto_reward_ledger
for each statement
execute function public.prevent_crypto_reward_ledger_mutation();

revoke all on function public.prevent_crypto_reward_ledger_mutation() from public, anon, authenticated;

comment on function public.prevent_crypto_reward_ledger_mutation()
is 'Blocks UPDATE, DELETE, and TRUNCATE so verified reward credits remain append-only.';
