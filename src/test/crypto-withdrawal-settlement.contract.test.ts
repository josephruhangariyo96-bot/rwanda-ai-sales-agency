import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const migration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261206153000_atomic_admin_crypto_withdrawal_audit.sql"),
  "utf8",
);
const adminFunctions = readFileSync(
  resolve(process.cwd(), "src/lib/crypto-admin.functions.ts"),
  "utf8",
);


const submissionMigration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261206183000_harden_crypto_withdrawals_and_wallet_rls.sql"),
  "utf8",
);

describe("crypto withdrawal settlement safety contract", () => {
  it("restricts withdrawal status changes to administrators", () => {
    expect(migration).toMatch(/v_actor is null or not public\.has_role\(v_actor, 'admin'::public\.app_role\)/i);
    expect(migration).toMatch(/revoke all on function public\.admin_update_crypto_withdrawal\(uuid, text, text, text\) from public, anon/i);
    expect(migration).toMatch(/grant execute on function public\.admin_update_crypto_withdrawal\(uuid, text, text, text\) to authenticated/i);
    expect(adminFunctions).toMatch(/await assertCryptoAdmin\(context\);[\s\S]*?rpc\("admin_update_crypto_withdrawal"/i);
  });

  it("requires a non-empty transaction reference before recording a withdrawal as paid", () => {
    expect(migration).toMatch(/p_status = 'paid' and \(p_tx_hash is null or length\(btrim\(p_tx_hash\)\) < 8 or length\(btrim\(p_tx_hash\)\) > 200\)/i);
    expect(adminFunctions).toMatch(/status !== "paid" \|\| !!v\.tx_hash/i);
    expect(adminFunctions).toMatch(/tx_hash: z\.string\(\)\.trim\(\)\.min\(8\)\.max\(200\)\.optional\(\)/i);
    expect(adminFunctions).toMatch(/A blockchain transaction hash is required to record a payout as paid/i);
  });

  it("enforces database-side upper bounds for settlement references", () => {
    expect(migration).toMatch(/p_tx_hash is not null and length\(btrim\(p_tx_hash\)\) > 200/i);
    expect(migration).toMatch(/p_provider_reference is not null and length\(btrim\(p_provider_reference\)\) > 200/i);
    expect(adminFunctions).toMatch(/provider_reference: z\.string\(\)\.trim\(\)\.max\(200\)\.optional\(\)/i);
  });

  it("locks the withdrawal row and refuses changes after paid or rejected finalization", () => {
    expect(migration).toMatch(/where id = p_id[\s\S]*?for update/i);
    expect(migration).toMatch(/v_old\.status in \('paid', 'rejected'\)/i);
    expect(migration).toMatch(/A paid or rejected withdrawal is closed and cannot be changed/i);
  });

  it("writes an audit event with the old and new status and payout reference presence", () => {
    expect(migration).toMatch(/insert into public\.crypto_audit_events/i);
    expect(migration).toMatch(/'previous_status', v_old\.status/i);
    expect(migration).toMatch(/'new_status', p_status/i);
    expect(migration).toMatch(/'tx_hash_provided'/i);
  });

  it("forces member-submitted withdrawals into the review queue and strips settlement references", () => {
    expect(submissionMigration).toMatch(/create or replace function public\.enforce_crypto_withdrawal_submission\(\)[\s\S]*?security invoker/i);
    expect(submissionMigration).toMatch(/if auth\.uid\(\) is not null[\s\S]*?not public\.has_role\(auth\.uid\(\), 'admin'::public\.app_role\)[\s\S]*?new\.status := 'recorded'[\s\S]*?new\.tx_hash := null[\s\S]*?new\.provider_reference := null[\s\S]*?new\.created_at := now\(\)/i);
    expect(submissionMigration).toMatch(/before insert on public\.crypto_withdrawal_records[\s\S]*?execute function public\.enforce_crypto_withdrawal_submission\(\)/i);
  });

  it("keeps member withdrawal reads scoped to the authenticated owner or administrator", () => {
    expect(submissionMigration).toMatch(/create policy "Members and admins read withdrawal records"[\s\S]*?for select to authenticated[\s\S]*?user_id = \(select auth\.uid\(\)\)[\s\S]*?public\.has_role\(\(select auth\.uid\(\)\), 'admin'::public\.app_role\)/i);
  });

  it("records an externally completed transfer but does not send funds", () => {
    expect(adminFunctions).toMatch(/This records an externally completed transfer; it does not send funds or prove settlement by itself/i);
    expect(adminFunctions).not.toMatch(/transferFrom|sendTransaction|withdraw\(/i);
  });
});
