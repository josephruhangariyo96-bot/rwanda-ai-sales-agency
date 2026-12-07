import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const migration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261207100000_credit_verified_crypto_claims_to_member_balance.sql"),
  "utf8",
);
const appendOnlyMigration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261207180000_enforce_crypto_reward_ledger_append_only.sql"),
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

  it("blocks UPDATE and DELETE mutations of the verified reward ledger", () => {
    expect(appendOnlyMigration).toMatch(/before update or delete on public\\.crypto_reward_ledger[\\s\\S]*?for each row/i);
    expect(appendOnlyMigration).toMatch(/raise exception 'crypto_reward_ledger is append-only; % is not permitted', tg_op/i);
    expect(appendOnlyMigration).toMatch(/using errcode = '55000'/i);
  });

  it("blocks TRUNCATE so the reward ledger cannot be cleared in bulk", () => {
    expect(appendOnlyMigration).toMatch(/before truncate on public\\.crypto_reward_ledger[\\s\\S]*?for each statement/i);
    expect(appendOnlyMigration).toMatch(/execute function public\\.prevent_crypto_reward_ledger_mutation\\(\\)/i);
    expect(appendOnlyMigration).toMatch(/set search_path = ''/i);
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

  it("keeps pool telemetry ingestion limited to observation fields", () => {
    expect(telemetryIngest).toMatch(/const allowedFields = new Set\(\[[\s\S]*?"watcher_id"[\s\S]*?"hashrate"[\s\S]*?"active_workers"[\s\S]*?"source_observed_at"[\s\S]*?\]\)/);
    expect(telemetryIngest).toMatch(/Object\.keys\(body\)\.some\(\(key\) => !allowedFields\.has\(key\)\)/);
    expect(telemetryIngest).toMatch(/data_status: "observed"/);
    expect(telemetryIngest).toMatch(/Collector-authenticated observation only; F2Pool source data has not been independently verified/);
    expect(telemetryIngest).not.toMatch(/crypto_reward_ledger|crypto_member_balances|admin_review_crypto_reward_claim/i);
    expect(telemetryIngest).not.toMatch(/body\\.provider_reported_(?:unpaid_amount|asset)|body\\.provider_payout_status/);
    expect(telemetryIngest).toMatch(/provider_reported_unpaid_amount: null/);
    expect(telemetryIngest).toMatch(/provider_reported_asset: null/);
    expect(telemetryIngest).toMatch(/provider_payout_status: null/);
  });

  it("does not allow observed pool snapshots to become reward-ledger inputs", () => {
    expect(migration).toMatch(/select \* into v_claim from public\.crypto_opportunity_claims where id=p_claim_id for update/i);
    expect(migration).toMatch(/insert into public\.crypto_reward_ledger\(user_id,claim_id,asset_symbol,amount\)/i);
    expect(migration).not.toMatch(/crypto_member_pool_snapshots|crypto_member_pool_watchers|hashrate|active_workers|data_status/i);
    expect(telemetryIngest).not.toMatch(/insert into public\.crypto_reward_ledger|crypto_member_balances/i);
  });


  it("authenticates bounded, fresh collector payloads before processing observations", () => {
    expect(telemetryIngest).toMatch(/MAX_BODY_BYTES = 16_384/);
    expect(telemetryIngest).toMatch(/total > MAX_BODY_BYTES/);
    expect(telemetryIngest).toMatch(/Math\.abs\(Date\.now\(\) - timestampMs\) > MAX_CLOCK_SKEW_MS/);
    expect(telemetryIngest).toMatch(/sign\(secret, timestamp \+ "\." \+ raw\)/);
    expect(telemetryIngest).toMatch(/safeEqual\(signature\.toLowerCase\(\), expected\)/);
  });

  it("rechecks the collector kill switch and member consent before snapshot writes", () => {
    expect(telemetryIngest).toMatch(/controls\[0\]\?\.enabled !== true/);
    expect(telemetryIngest).toMatch(/watcher\.read_only_url !== suppliedUrl\.toString\(\)/);
    expect(telemetryIngest).toMatch(/watcher\.auto_sync_enabled !== true \|\| watcher\.watcher_permission_level !== 1/);
    expect(telemetryIngest).toMatch(/on_conflict: "watcher_id,provider_account_ref"/);
    expect(telemetryIngest).toMatch(/resolution=ignore-duplicates,return=representation/);

    const killSwitchCheck = telemetryIngest.indexOf("controls[0]?.enabled !== true");
    const consentCheck = telemetryIngest.indexOf("watcher.auto_sync_enabled !== true");
    const snapshotWrite = telemetryIngest.indexOf('fetch(rest + "/crypto_member_pool_snapshots?');
    expect(killSwitchCheck).toBeGreaterThan(-1);
    expect(consentCheck).toBeGreaterThan(-1);
    expect(snapshotWrite).toBeGreaterThan(-1);
    expect(killSwitchCheck).toBeLessThan(snapshotWrite);
    expect(consentCheck).toBeLessThan(snapshotWrite);
  });

});
