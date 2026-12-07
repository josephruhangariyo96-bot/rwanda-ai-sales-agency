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
    expect(functionSource).toContain("crypto_pool_collector_control");
    expect(functionSource).toContain('controls[0]?.enabled !== true');
    expect(functionSource).toContain("permission_level_one_metrics_only");
    expect(functionSource).toContain("ALLOWED_HASHRATE_UNITS");
    expect(functionSource).toContain("hashrate > 1e30");
    expect(functionSource).toContain("workers > 1_000_000");
    expect(functionSource).toContain("invalid_permission_one_metrics");
  });

  it("binds incoming data to the member's saved F2Pool watcher URL", () => {
    expect(functionSource).toContain("crypto_member_pool_watchers");
    expect(functionSource).toContain("watcher.read_only_url !== suppliedUrl.toString()");
    expect(functionSource).toContain('watcher.provider !== "f2pool"');
    expect(functionSource).toContain("watcher.user_id");
    expect(functionSource).toContain("auto_sync_enabled,watcher_permission_level");
    expect(functionSource).toContain("watcher.auto_sync_enabled !== true");
    expect(functionSource).toContain("watcher.watcher_permission_level !== 1");
  });

  it("does not persist or return the member's bearer watcher URL", () => {
    // The URL is used only for exact source matching; stored event metadata is an opaque event key.
    expect(functionSource).toContain("watcher.read_only_url !== suppliedUrl.toString()");
    expect(functionSource).toContain("provider_account_ref: eventKey");
    expect(functionSource).not.toContain("source_url:");
    expect(functionSource).not.toContain("read_only_url:");
    expect(functionSource).not.toContain("watcherUrl");
  });

  it("uses a database uniqueness constraint for atomic event replay protection", () => {
    expect(functionSource).toContain('on_conflict: "watcher_id,provider_account_ref"');
    expect(functionSource).toContain("resolution=ignore-duplicates,return=representation");
    expect(idempotencyMigration).toContain("unique index");
    expect(idempotencyMigration).toContain("(watcher_id, provider_account_ref)");
  });

  it("never upgrades collector data to verified or credits member balances", () => {
    expect(functionSource).toContain('data_status: "observed"');
    expect(atomicGuardMigration).toContain("not been independently verified");
    expect(functionSource).not.toMatch(/crypto_member_balances|crypto_reward_ledger/);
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
    expect(functionSource).toContain("invalid_permission_one_metrics");
    expect(functionSource).toContain("Number.isSafeInteger(workers)");
    expect(functionSource).toContain("ALLOWED_HASHRATE_UNITS");
    expect(functionSource).toContain("workers > 1_000_000");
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
