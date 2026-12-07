import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const migration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261207100000_credit_verified_crypto_claims_to_member_balance.sql"),
  "utf8",
) + "\n" + readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261207130000_persist_reward_admin_verification_attestation.sql"),
  "utf8",
);
const adminUi = readFileSync(
  resolve(process.cwd(), "src/routes/_authenticated/crypto-admin.tsx"),
  "utf8",
);
const adminFunctions = readFileSync(
  resolve(process.cwd(), "src/lib/crypto-admin.functions.ts"),
  "utf8",
);

describe("verified crypto reward crediting security contract", () => {
  it("keeps reward review RPC executable only by service_role", () => {
    expect(migration).toMatch(/revoke all on function public\.admin_review_crypto_reward_claim\(uuid,uuid,text,numeric,text,text,text,text\) from public,anon,authenticated/i);
    expect(migration).toMatch(/grant execute on function public\.admin_review_crypto_reward_claim\(uuid,uuid,text,numeric,text,text,text,text\) to service_role/i);
    expect(migration).not.toMatch(/grant execute on function public\.admin_review_crypto_reward_claim[^;]*to authenticated/i);
  });

  it("credits a claim at most once using the claim ID as the ledger key", () => {
    expect(migration).toMatch(/unique \(claim_id\)/i);
    expect(migration).toMatch(/on conflict \(claim_id\) do nothing/i);
    expect(migration).toMatch(/if v_inserted = 1 then/i);
  });

  it("requires a provider reference before confirmation", () => {
    expect(migration).toMatch(/if v_event_id is null and v_tx_hash is null then/i);
    expect(adminFunctions).toMatch(/provider_event_id: data\.provider_event_id \?\? null/i);
    expect(adminFunctions).toMatch(/transaction_hash: data\.transaction_hash \?\? null/i);
  });

  it("requires an explicit admin attestation before confirming a reward", () => {
    expect(adminUi).toMatch(/claim-verified-check-/);
    expect(adminUi).toMatch(/independentlyChecked/);
    expect(adminUi).toMatch(/if \(status === "confirmed" && !independentlyChecked\)/);
    expect(adminFunctions).toMatch(/admin_attested: z\.boolean\(\)\.optional\(\)/);
    expect(adminFunctions).toMatch(/p_admin_attested: data\.admin_attested === true/);
    expect(migration).toMatch(/p_admin_attested is distinct from true/i);
    expect(migration).toMatch(/admin_independently_attested.*p_admin_attested/i);
  });
});
