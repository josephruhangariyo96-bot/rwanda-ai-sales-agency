import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ingestion = readFileSync(
  resolve(process.cwd(), "supabase/functions/ingest-pool-telemetry/index.ts"),
  "utf8",
);

describe("F2Pool permission-level-one ingestion contract", () => {
  it("accepts only the explicitly approved telemetry payload fields", () => {
    expect(ingestion).toContain("const allowedFields = new Set([");
    expect(ingestion).toContain('"watcher_id"');
    expect(ingestion).toContain('"event_id"');
    expect(ingestion).toContain('"hashrate"');
    expect(ingestion).toContain('"active_workers"');
    expect(ingestion).toContain('"hashrate_unit"');
    expect(ingestion).toContain('"source_observed_at"');
    expect(ingestion).toContain('error: "permission_level_one_fields_only"');
    expect(ingestion).toContain("Object.keys(body).some((key) => !allowedFields.has(key))");
  });

  it("does not permit revenue, payout, wallet, or payment identifiers in the allowlist", () => {
    const allowlist = ingestion.match(/const allowedFields = new Set\(\[([\s\S]*?)\]\);/)?.[1] ?? "";
    for (const forbidden of [
      "revenue", "unpaid_balance", "provider_reported_unpaid_amount", "provider_reported_asset", "provider_payout_status", "wallet", "payment_id",
      "transaction_id", "deposit", "withdrawal",
    ]) {
      expect(allowlist).not.toContain(forbidden);
    }
  });
});
