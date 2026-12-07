import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const route = readFileSync(
  resolve(process.cwd(), "src/routes/_authenticated/crypto.tsx"),
  "utf8",
);

describe("member pool snapshot dashboard", () => {
  it("loads only the signed-in member's snapshots and orders newest first", () => {
    expect(route).toMatch(/from\("crypto_member_pool_snapshots"\)[\s\S]*?\.eq\("user_id", auth\.user\.id\)[\s\S]*?\.order\("fetched_at", \{ ascending: false \}\)/);
  });

  it("renders provider telemetry separately from Hub reward balances", () => {
    expect(route).toContain("Provider unpaid:");
    expect(route).toContain("setPoolSnapshots(snapshotRows.data ?? []);");
    expect(route).toContain("snapshot.watcher_id === watcher.id");
    expect(route).toContain("snapshot.data_status");
    expect(route).toContain("snapshot.fetched_at");
    expect(route).not.toMatch(/from\("crypto_member_pool_snapshots"\)[\s\S]*?\.(insert|upsert|update)\(/);
  });
});
