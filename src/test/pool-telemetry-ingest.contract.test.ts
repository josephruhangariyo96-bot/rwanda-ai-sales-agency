import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const supabaseConfig = readFileSync(resolve(process.cwd(), "supabase/config.toml"), "utf8");

const idempotencyMigration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261207160000_unique_pool_snapshot_ingest_events.sql"),
  "utf8",
);

const functionSource = readFileSync(
  resolve(process.cwd(), "supabase/functions/ingest-pool-telemetry/index.ts"),
  "utf8",
);

const atomicGuardMigration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261207250000_atomic_pool_telemetry_ingest_guard.sql"),
  "utf8",
);

describe("signed pool telemetry ingestion security", () => {
  it("requires a fresh HMAC signature over the exact raw request body", () => {
    expect(functionSource).toContain("POOL_TELEMETRY_INGEST_SECRET");
    expect(functionSource).toContain("secret.length < 32");
    expect(supabaseConfig).toContain("[functions.ingest-pool-telemetry]");
    expect(supabaseConfig).toContain("verify_jwt = false");
    expect(functionSource).toContain('request.headers.get("x-chh-timestamp")');
    expect(functionSource).toContain('request.headers.get("x-chh-signature")');
    expect(functionSource).toContain('timestamp + "." + raw');
    expect(functionSource).toContain("MAX_CLOCK_SKEW_MS");
    expect(functionSource).toContain("/rpc/ingest_crypto_pool_telemetry_snapshot");
  });

  it("does not persist or return the member's bearer watcher URL", () => {
    // The URL is passed only to the service-role RPC for an exact match against
    // the member-owned watcher row; it is not persisted in snapshot metadata.
    expect(functionSource).toContain("p_source_url: suppliedUrl.toString()");
    expect(functionSource).not.toContain("read_only_url:");
    expect(functionSource).not.toContain("watcherUrl");
    expect(atomicGuardMigration).toContain("w.read_only_url = p_source_url");
    expect(atomicGuardMigration).toContain("'ingest:' || p_event_id::text");
    expect(atomicGuardMigration).not.toContain("source_url,");
  });

  it("rejects event ID reuse when the telemetry payload has changed", () => {
    expect(atomicGuardMigration).toContain("event_id_payload_conflict");
    expect(atomicGuardMigration).toContain("v_existing_snapshot.hashrate is distinct from p_hashrate");
    expect(atomicGuardMigration).toContain("v_existing_snapshot.hashrate_unit is distinct from p_hashrate_unit");
    expect(atomicGuardMigration).toContain("v_existing_snapshot.active_workers is distinct from p_active_workers");
    expect(atomicGuardMigration).toContain("v_existing_snapshot.source_observed_at is distinct from p_source_observed_at");
    expect(functionSource).toContain('databaseCode === "23505"');
    expect(functionSource).toContain('error: "event_id_payload_conflict" }, 409');
  });

  it("uses a database uniqueness constraint for atomic event replay protection", () => {
    expect(atomicGuardMigration).toContain("on conflict (watcher_id, provider_account_ref) do nothing");
    expect(atomicGuardMigration).toContain("p_event_id");
    expect(idempotencyMigration).toContain("unique index");
    expect(idempotencyMigration).toContain("(watcher_id, provider_account_ref)");
  });

  it("rejects all non-null revenue and payout fields for permission level one", () => {
    expect(functionSource).toContain("unpaid !== null");
    expect(functionSource).toContain("unpaid === undefined");
    expect(functionSource).toContain("permission_level_one_metrics_only");
    expect(functionSource).toContain("const unpaid = optionalNumber(body.provider_reported_unpaid_amount)");
    expect(functionSource).toContain("const asset = body.provider_reported_asset");
    expect(functionSource).toContain("const payoutStatus = body.provider_payout_status");
  });

  it("never upgrades collector data to verified or credits member balances", () => {
    expect(atomicGuardMigration).toContain("'observed'");
    expect(atomicGuardMigration).toContain("not been independently verified");
    expect(atomicGuardMigration).not.toMatch(/crypto_member_balances|crypto_reward_ledger/);
    expect(functionSource).not.toContain('data_status: "verified"');
  });

  it("validates values, source host and request size", () => {
    expect(functionSource).toContain("MAX_BODY_BYTES");
    expect(functionSource).toContain("request.body.getReader()");
    expect(functionSource).toContain("reader.cancel()");
    expect(functionSource).toContain("content_type_must_be_json");
    expect(functionSource).toContain("invalid_json_object");
    expect(functionSource).toContain("source_url_not_allowed");
    expect(functionSource).toContain("/^\\/mining-user-[a-z0-9-]+\\/[A-Za-z0-9_-]+$/");
    expect(atomicGuardMigration).toContain("p_hashrate > 1e30");
    expect(atomicGuardMigration).toContain("p_hashrate_unit not in");
    expect(atomicGuardMigration).toContain("p_active_workers > 1000000");
    expect(atomicGuardMigration).toContain("p_source_observed_at < now() - interval '7 days'");
  });

  it("keeps the atomic database boundary privileged and narrowly scoped", () => {
    expect(atomicGuardMigration).toContain("security definer");
    expect(atomicGuardMigration).toContain("set search_path = ''");
    expect(atomicGuardMigration).toContain("revoke all on function public.ingest_crypto_pool_telemetry_snapshot");
    expect(atomicGuardMigration).toContain("from public, anon, authenticated");
    expect(atomicGuardMigration).toContain("grant execute on function public.ingest_crypto_pool_telemetry_snapshot");
    expect(atomicGuardMigration).toContain("to service_role");
    expect(atomicGuardMigration.indexOf("from public.crypto_pool_collector_control")).toBeLessThan(
      atomicGuardMigration.indexOf("from public.crypto_member_pool_watchers"),
    );
    expect(atomicGuardMigration).toContain("provider_reported_unpaid_amount,");
    expect(atomicGuardMigration).toContain("provider_reported_asset,");
    expect(atomicGuardMigration).toContain("provider_payout_status,");
    expect(atomicGuardMigration).toContain("    null,\n    null,\n    null,\n    'observed'");
  });

  it("delegates the final consent and kill-switch check to one atomic database transaction", () => {
    expect(functionSource).toContain("/rpc/ingest_crypto_pool_telemetry_snapshot");
    expect(functionSource).toContain("p_watcher_id: watcherId");
    expect(functionSource).toContain("p_source_url: suppliedUrl.toString()");
    expect(functionSource).not.toContain("/crypto_pool_collector_control?");
    expect(functionSource).not.toContain("/crypto_member_pool_watchers?");
    expect(functionSource).not.toContain("/crypto_member_pool_snapshots?");
    expect(atomicGuardMigration).toContain("for share");
    expect(atomicGuardMigration).toContain("c.singleton = true");
    expect(atomicGuardMigration).toContain("v_enabled is distinct from true");
    expect(atomicGuardMigration).toContain("w.auto_sync_enabled = true");
    expect(atomicGuardMigration).toContain("w.watcher_permission_level = 1");
    expect(atomicGuardMigration).toContain("w.read_only_url = p_source_url");
    expect(atomicGuardMigration).toContain("on conflict (watcher_id, provider_account_ref) do nothing");
    expect(atomicGuardMigration).toContain("from public, anon, authenticated");
    expect(atomicGuardMigration).toContain("to service_role");
    expect(atomicGuardMigration).not.toMatch(/crypto_member_balances|crypto_reward_ledger/);
  });

});
