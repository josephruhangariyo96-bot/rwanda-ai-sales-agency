import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const supabaseConfig = readFileSync(resolve(process.cwd(), "supabase/config.toml"), "utf8");
const atomicMigration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261207250000_atomic_pool_telemetry_snapshot_ingest.sql"),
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

  it("writes only through the atomic server-side consent guard", () => {
    expect(functionSource).toContain("/rpc/ingest_member_pool_telemetry_snapshot");
    expect(functionSource).toContain("p_watcher_id: watcherId");
    expect(functionSource).toContain("p_event_id: eventId");
    expect(functionSource).toContain("p_source_url: sourceUrl");
    expect(functionSource).toContain("snapshot_write_unavailable");
    expect(functionSource).not.toContain("atomic_consent_write_guard_unavailable");
    expect(functionSource).not.toContain("crypto_member_balances");
    expect(functionSource).not.toContain("crypto_reward_ledger");
  });

  it("serializes ingestion against consent revocation and kill-switch disable", () => {
    expect(atomicMigration).toContain("for share");
    expect(atomicMigration).toMatch(/where w\.id = p_watcher_id[\s\S]*?for share/i);
    expect(atomicMigration).toContain("auto_sync_enabled is not true");
    expect(atomicMigration).toContain("watcher_permission_level <> 1");
    expect(atomicMigration).toContain("v_watcher.read_only_url <> p_source_url");
    expect(atomicMigration).toContain("data_status");
    expect(atomicMigration).toContain("'observed'");
    expect(atomicMigration).toContain("on conflict (watcher_id, ingest_event_id)");
    expect(atomicMigration).toContain("to service_role");
    expect(atomicMigration).toContain("from public, anon, authenticated");
  });

  it("deduplicates repeated collector events using the dedicated ingest event ID", () => {
    expect(atomicMigration).toMatch(/create unique index if not exists crypto_member_pool_snapshots_watcher_ingest_event_uidx[\\s\\S]*?on public\\.crypto_member_pool_snapshots \\(watcher_id, ingest_event_id\\)/i);
    expect(atomicMigration).toContain("on conflict (watcher_id, ingest_event_id)");
    expect(atomicMigration).not.toMatch(/insert into public\\.crypto_member_balances/i);
    expect(atomicMigration).not.toMatch(/insert into public\\.crypto_reward_ledger/i);
  });;
});
