import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const route = readFileSync(
  resolve(process.cwd(), "src/routes/_authenticated/crypto.tsx"),
  "utf8",
);

describe("member pool telemetry display contract", () => {
  it("loads only the signed-in member's read-only snapshots", () => {
    expect(route).toMatch(/from\("crypto_member_pool_snapshots"\)[\s\S]*?\.eq\("user_id", auth\.user\.id\)/);
    expect(route).toMatch(/\.order\("fetched_at", \{ ascending: false \}\)\.limit\(100\)/);
  });

  it("distinguishes missing, observed, verified, stale and unavailable data", () => {
    expect(route).toContain("Linked — watcher only; no telemetry synced.");
    expect(route).toContain("Provider-reported · not independently verified");
    expect(route).toContain("Verified source · not a reward credit");
    expect(route).toContain("Stale provider data");
    expect(route).toContain("Provider data unavailable");
  });

  it("keeps provider unpaid estimates informational and separate from Hub balances", () => {
    expect(route).toContain("informational only, not withdrawable.");
    expect(route).not.toMatch(/from\("crypto_member_pool_snapshots"\)[\s\S]*?\.insert\(/);
    expect(route).not.toMatch(/from\("crypto_member_balances"\)[\s\S]*?\.insert\(/);
    expect(route).not.toMatch(/from\("crypto_reward_ledger"\)[\s\S]*?\.insert\(/);
  });
});
