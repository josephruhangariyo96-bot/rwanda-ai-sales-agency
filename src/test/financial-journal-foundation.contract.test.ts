import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const migration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261207260000_add_append_only_financial_journal.sql"),
  "utf8",
);

describe("append-only financial journal foundation", () => {
  it("keeps all financial journal writes behind the service-role RPC", () => {
    expect(migration).toContain("security definer");
    expect(migration).toContain("set search_path = ''");
    expect(migration).toContain("revoke all on function public.post_crypto_financial_transaction");
    expect(migration).toContain("from public, anon, authenticated");
    expect(migration).toContain("grant execute on function public.post_crypto_financial_transaction");
    expect(migration).toContain("to service_role");
    expect(migration).toContain("revoke insert, update, delete on public.crypto_financial_transactions from service_role");
    expect(migration).toContain("revoke insert, update, delete on public.crypto_financial_postings from service_role");
    expect(migration).toContain("revoke all on public.crypto_financial_postings from public, anon, authenticated");
    expect(migration).toContain("revoke all on public.crypto_financial_transactions from public, anon, authenticated");
  });

  it("requires balanced positive postings for one asset", () => {
    expect(migration).toContain("v_debits <> v_credits");
    expect(migration).toContain("v_amount <= 0");
    expect(migration).toContain("scale(v_amount) > 12");
    expect(migration).toContain("999999999999999999.999999999999");
    expect(migration).toContain("jsonb_array_length(p_postings) not between 2 and 50");
    expect(migration).toContain("a.is_member_controlled = true and v_member_id is not null");
    expect(migration).toContain("a.is_member_controlled = false and v_member_id is null");
    expect(migration).toContain("p_asset_code !~");
    expect(migration).toContain("unbalanced_financial_transaction");
  });

  it("uses an idempotency key and rejects a changed payload on replay", () => {
    expect(migration).toContain("event_key text not null unique");
    expect(migration).toContain("on conflict (event_key) do nothing");
    expect(migration).toContain("financial_event_key_payload_conflict");
    expect(migration).toContain("v_existing.postings_payload is distinct from p_postings");
  });

  it("keeps the journal append-only", () => {
    expect(migration).toContain("before update or delete on public.crypto_financial_transactions");
    expect(migration).toContain("before update or delete on public.crypto_financial_postings");
    expect(migration).toContain("financial_journal_is_append_only");
  });

  it("limits member reads to their own postings and admins' transaction details", () => {
    expect(migration).toContain("member_id = auth.uid() or public.has_role(auth.uid(), 'admin')");
    expect(migration).toContain("on public.crypto_financial_transactions for select to authenticated");
    expect(migration).toContain("using (public.has_role(auth.uid(), 'admin'))");
  });

  it("does not write member balances, claims, withdrawals, or provider telemetry", () => {
    expect(migration).not.toMatch(/insert into public\.crypto_member_balances/i);
    expect(migration).not.toMatch(/insert into public\.crypto_reward_ledger/i);
    expect(migration).not.toMatch(/crypto_member_pool_snapshots/i);
    expect(migration).not.toMatch(/crypto_withdrawal/i);
  });
});
