import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const migration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261207120000_add_member_pool_watcher_links.sql"),
  "utf8",
);
const memberRoute = readFileSync(
  resolve(process.cwd(), "src/routes/_authenticated/crypto.tsx"),
  "utf8",
);

describe("F2Pool watcher database security contract", () => {
  it("enforces HTTPS F2Pool watcher URLs with literal-dot hostname matching", () => {
    expect(migration).toContain(
      String.raw`read_only_url ~ '^https://([a-z0-9-]+\.)?f2pool\.com/mining-user-`,
    );
    expect(migration).not.toContain(String.raw`\\.`);
  });

  it("enables RLS and grants authenticated members only the required operations", () => {
    expect(migration).toMatch(/enable row level security/i);
    expect(migration).toMatch(/revoke all on public\.crypto_member_pool_watchers from anon, authenticated/i);
    expect(migration).toMatch(/grant select, insert, delete on public\.crypto_member_pool_watchers to authenticated/i);
    expect(migration).not.toMatch(/grant .*update.* on public\.crypto_member_pool_watchers/i);
  });

  it("scopes read, insert and delete policies to the signed-in owner", () => {
    expect(migration).toMatch(/for select to authenticated\s+using \(user_id = \(select auth\.uid\(\)\)\)/i);
    expect(migration).toMatch(/for insert to authenticated\s+with check \(user_id = \(select auth\.uid\(\)\)\)/i);
    expect(migration).toMatch(/for delete to authenticated\s+using \(user_id = \(select auth\.uid\(\)\)\)/i);
    expect(migration).toMatch(/unique \(user_id, read_only_url\)/i);
  });

  it("loads member balances, claims and withdrawals through private statement RPC", () => {
    expect(memberRoute).toContain('rpc("get_my_crypto_account_statement", { p_limit: 100 })');
    expect(memberRoute).toContain("accountStatement?.balances");
    expect(memberRoute).toContain("accountStatement?.reward_history");
    expect(memberRoute).toContain("accountStatement?.withdrawals");
    expect(memberRoute).toContain("accountStatement?.claims");
    expect(memberRoute).toMatch(/Verified reward balances/);
    expect(memberRoute).toMatch(/Read-only ledger/);
  });
});
