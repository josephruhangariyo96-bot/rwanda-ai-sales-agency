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
    expect(functionSource).toContain("safeEqual(signature.toLowerCase(), expected)");
  });

  it("accepts only bounded permission-level-one observation fields", () => {
    expect(functionSource).toContain("MAX_BODY_BYTES = 16_384");
    expect(functionSource).toContain("request.body.getReader()");
    expect(functionSource).toContain("reader.cancel()");
    expect(functionSource).toContain("permission_level_one_fields_only");
    expect(functionSource).toContain("source_url_not_allowed");
    expect(functionSource).toContain("ALLOWED_HASHRATE_UNITS");
    expect(functionSource).toContain("invalid_permission_one_metrics");
    expect(functionSource).toContain("Number.isSafeInteger(workers)");
  });

  it("fails closed because separate consent reads cannot authorize a later snapshot insert", () => {
    expect(functionSource).toContain("atomic_consent_write_guard_unavailable");
    expect(functionSource).not.toContain("crypto_member_pool_snapshots");
    expect(functionSource).not.toContain('fetch(rest + "/crypto_member_pool_snapshots?');
    expect(functionSource).not.toContain("crypto_member_balances");
    expect(functionSource).not.toContain("crypto_reward_ledger");
  });

  it("retains database uniqueness as a future duplicate-event safeguard", () => {
    expect(idempotencyMigration).toContain("unique index");
    expect(idempotencyMigration).toContain("(watcher_id, provider_account_ref)");
  });
});
