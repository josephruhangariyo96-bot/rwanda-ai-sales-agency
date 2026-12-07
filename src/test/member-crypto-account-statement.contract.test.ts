import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const migration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261207280000_add_member_crypto_account_statement.sql"),
  "utf8",
);

describe("private member crypto account statement RPC", () => {
  it("requires an authenticated user and fixes the member scope to auth.uid()", () => {
    expect(migration).toContain("v_user_id uuid := auth.uid()");
    expect(migration).toContain("if v_user_id is null");
    expect(migration).toContain("where b.user_id = v_user_id");
    expect(migration).toContain("where user_id = v_user_id");
    expect(migration).not.toMatch(/p_user_id|p_member_id/i);
  });

  it("bounds every history collection and rejects unsafe limits", () => {
    expect(migration).toContain("p_limit < 1 or p_limit > 100");
    expect(migration.match(/limit p_limit/g)?.length).toBe(3);
  });

  it("returns own balances, verified reward ledger, claims, and withdrawals only", () => {
    expect(migration).toContain("'balances'");
    expect(migration).toContain("'available_amount'");
    expect(migration).toContain("'reward_history'");
    expect(migration).toContain("'verified_amount'");
    expect(migration).toContain("'participation_id'");
    expect(migration).toContain("'evidence_url'");
    expect(migration).toContain("'admin_note'");
    expect(migration).toContain("'withdrawals'");
    expect(migration).toContain("'tx_hash'");
    expect(migration).toContain("'destination_address'");
  });

  it("exports the signed-in member statement and neutralizes spreadsheet formulas", () => {
    const memberRoute = readFileSync(
      resolve(process.cwd(), "src/routes/_authenticated/crypto.tsx"),
      "utf8",
    );
    expect(memberRoute).toContain("function exportMemberAccountStatement()");
    expect(memberRoute).toContain("statementAsOf");
    expect(memberRoute).toContain("text/csv;charset=utf-8");
    expect(memberRoute).toContain("/^[=+@\\\\t\\\\r-]/");
    expect(memberRoute).toContain("rewardClaims");
    expect(memberRoute).toContain("withdrawals");
  });
  it("is read-only and grants execution only to authenticated users", () => {
    expect(migration).toContain("stable");
    expect(migration).toContain("security definer");
    expect(migration).toContain("set search_path = ''");
    expect(migration).toContain("from public, anon");
    expect(migration).toContain("to authenticated");
    expect(migration).not.toMatch(/\b(insert|update|delete)\s+into?\s+public\./i);
  });
});
