import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const migration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261207100000_credit_verified_crypto_claims_to_member_balance.sql"),
  "utf8",
);
const claimMigration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261206130653_crypto_daily_participation_and_reward_claims.sql"),
  "utf8",
);
const transactionHashMigration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261206131051_prevent_duplicate_crypto_reward_claim_tx_hash.sql"),
  "utf8",
);
const telemetryIngest = readFileSync(
  resolve(process.cwd(), "supabase/functions/ingest-pool-telemetry/index.ts"),
  "utf8",
);
const telemetryAtomicMigration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261207250000_atomic_pool_telemetry_snapshot_ingest.sql"),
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

  it("pins the privileged reward review RPC search path", () => {
    expect(migration).toMatch(/security definer set search_path = ''/i);
    expect(migration).toMatch(/language plpgsql security definer set search_path = '' as \$\$[\s\S]*?end; \$\$;/i);
    expect(migration).toMatch(/public\.has_role\(p_actor_user_id,\s*'admin'\)/i);
    expect(migration).toMatch(/revoke all on function public\.admin_review_crypto_reward_claim[\s\S]*?from public,anon,authenticated/i);
  });

  it("credits a claim at most once using the claim ID as the ledger key", () => {
    expect(migration).toMatch(/unique \(claim_id\)/i);
    expect(migration).toMatch(/on conflict \(claim_id\) do nothing/i);
    expect(migration).toMatch(/if v_inserted = 1 then/i);
  });

  it("prevents the same provider event from being credited through another claim", () => {
    expect(claimMigration).toMatch(/create unique index if not exists crypto_opportunity_claims_provider_event_uidx[\s\S]*?on public\.crypto_opportunity_claims\(provider_event_id\)/i);
  });

  it("prevents the same blockchain transaction from being submitted as multiple claims", () => {
    expect(transactionHashMigration).toMatch(/create unique index if not exists crypto_opportunity_claims_transaction_hash_uidx[\s\S]*?on public\.crypto_opportunity_claims\(transaction_hash\)/i);
  });

  it("keeps member balance and reward ledger writes outside authenticated client permissions", () => {
    expect(migration).toMatch(/revoke all on public\.crypto_member_balances from anon, authenticated/i);
    expect(migration).toMatch(/revoke all on public\.crypto_reward_ledger from anon, authenticated/i);
    expect(migration).toMatch(/grant select on public\.crypto_member_balances to authenticated/i);
    expect(migration).toMatch(/grant select on public\.crypto_reward_ledger to authenticated/i);
    expect(migration).not.toMatch(/grant (?:insert|update|delete|all) on public\.crypto_(?:member_balances|reward_ledger) to authenticated/i);
  });

  it("requires a provider reference before confirmation", () => {
    expect(migration).toMatch(/if v_event_id is null and v_tx_hash is null then/i);
    expect(adminFunctions).toMatch(/provider_event_id: data\.provider_event_id \?\? null/i);
    expect(adminFunctions).toMatch(/transaction_hash: data\.transaction_hash \?\? null/i);
  });

  it("never falls back to member-submitted references inside the privileged database RPC", () => {
    expect(migration).toMatch(/v_event_id := nullif\(trim\(p_provider_event_id\),''\)/i);
    expect(migration).toMatch(/v_tx_hash := nullif\(trim\(p_transaction_hash\),''\)/i);
    expect(migration).not.toMatch(/trim\(v_claim\.provider_event_id\)/i);
    expect(migration).not.toMatch(/trim\(v_claim\.transaction_hash\)/i);
  });

  it("stores only administrator-entered references on confirmed claims", () => {
    expect(migration).toMatch(/provider_event_id=case when p_status='confirmed' then v_event_id/i);
    expect(migration).toMatch(/transaction_hash=case when p_status='confirmed' then v_tx_hash/i);
  });

  it("requires an administrator-entered verification reference, not only a member-submitted claim reference", () => {
    expect(adminFunctions).toMatch(/provider_event_id: z\.string\(\)\.trim\(\)\.min\(3\)\.max\(200\)\.optional\(\)/);
    expect(adminFunctions).toMatch(/transaction_hash: z\.string\(\)\.trim\(\)\.min\(8\)\.max\(200\)\.optional\(\)/);
    expect(adminFunctions).toMatch(/status !== "confirmed"[\\s\\S]*?!!v\\.provider_event_id\\s*\\|\\|\\s*!!v\\.transaction_hash/);
    expect(adminFunctions).toMatch(/p_provider_event_id: data\.provider_event_id \?\? null/);
    expect(adminFunctions).toMatch(/p_transaction_hash: data\.transaction_hash \?\? null/);
  });

  it("requires an explicit admin attestation before confirming a reward", () => {
    expect(adminUi).toMatch(/claim-verified-check-/);
    expect(adminUi).toMatch(/independentlyChecked/);
    expect(adminUi).toMatch(/if \(status === "confirmed" && !independentlyChecked\)/);
  });

  it("writes telemetry only through the atomic consent guard, never the financial ledger", () => {
    expect(telemetryIngest).toContain("/rpc/ingest_member_pool_telemetry_snapshot");
    expect(telemetryAtomicMigration).toContain("auto_sync_enabled is not true");
    expect(telemetryAtomicMigration).toContain("watcher_permission_level <> 1");
    expect(telemetryAtomicMigration).toContain("data_status");
    expect(telemetryAtomicMigration).not.toContain("insert into public.crypto_reward_ledger");
    expect(telemetryAtomicMigration).not.toContain("crypto_member_balances");
    expect(telemetryIngest).not.toMatch(/crypto_reward_ledger|crypto_member_balances|admin_review_crypto_reward_claim/i);
  });

  it("does not allow observed pool snapshots to become reward-ledger inputs", () => {
    expect(migration).toContain("select * into v_claim from public.crypto_opportunity_claims where id=p_claim_id for update");
    expect(migration).toContain("insert into public.crypto_reward_ledger(user_id,claim_id,asset_symbol,amount)");
    expect(migration).not.toMatch(/crypto_member_pool_snapshots|crypto_member_pool_watchers|hashrate|active_workers|data_status/i);
    expect(telemetryIngest).not.toMatch(/insert into public\\.crypto_reward_ledger|crypto_member_balances/i);
  });

  it("authenticates bounded, fresh collector payloads before the atomic snapshot write", () => {
    expect(telemetryIngest).toMatch(/MAX_BODY_BYTES = 16_384/);
    expect(telemetryIngest).toMatch(/total > MAX_BODY_BYTES/);
    expect(telemetryIngest).toContain("Math.abs(Date.now() - timestampMs) > MAX_CLOCK_SKEW_MS");
    expect(telemetryIngest).toContain('sign(secret, timestamp + "." + raw)');
    expect(telemetryIngest).toContain("safeEqual(signature.toLowerCase(), expected)");
  });

});
