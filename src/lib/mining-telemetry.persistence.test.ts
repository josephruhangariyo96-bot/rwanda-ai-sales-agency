import { describe, expect, it, vi } from "vitest";
import {
  persistMiningProviderFailure,
  persistMiningProviderSnapshot,
} from "./mining-telemetry.server";

function telemetryDb(result: { error: { message: string } | null } = { error: null }) {
  const insert = vi.fn(async (_row: Record<string, unknown>) => result);
  const from = vi.fn((_table: string) => ({ insert }));
  return { db: { from }, from, insert };
}

describe("mining provider telemetry persistence", () => {
  it.each(["f2pool", "viabtc", "antpool"] as const)(
    "stores %s snapshots only in the telemetry table",
    async (provider) => {
      const { db, from, insert } = telemetryDb();
      await persistMiningProviderSnapshot(db, "admin-user", provider, "btc", {
        checkedAt: "2026-12-27T08:00:00.000Z",
        balance: 1.25,
        note: "Read-only provider observation.",
      });

      expect(from).toHaveBeenCalledTimes(1);
      expect(from).toHaveBeenCalledWith("crypto_provider_telemetry");
      expect(insert).toHaveBeenCalledTimes(1);
      expect(insert).toHaveBeenCalledWith(
        expect.objectContaining({
          provider_name: provider,
          asset_symbol: "BTC",
          request_status: "success",
          observed_at: "2026-12-27T08:00:00.000Z",
          created_by: "admin-user",
        }),
      );
      const row = insert.mock.calls[0][0];
      expect(row).not.toHaveProperty("wallet_balance");
      expect(row).not.toHaveProperty("ledger_entry");
      expect(row).not.toHaveProperty("commission");
    },
  );

  it("marks snapshots partial when any requested metric failed", async () => {
    const { db, insert } = telemetryDb();
    await persistMiningProviderSnapshot(db, "admin-user", "f2pool", "BTC", {
      checkedAt: "2026-12-27T08:00:00.000Z",
      connectionStatus: { balance: true, hashrate: false, workers: false },
    });

    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({ request_status: "partial" }),
    );
  });

  it("stores provider failures without raw messages or credentials", async () => {
    const { db, insert } = telemetryDb();
    await persistMiningProviderFailure(
      db,
      "admin-user",
      "viabtc",
      "btc",
      new Error(
        "ViaBTC provider API rejected request (code BAD_KEY); token=do-not-store",
      ),
    );

    const [row] = insert.mock.calls[0];
    expect(row).toMatchObject({
      provider_name: "viabtc",
      asset_symbol: "BTC",
      request_status: "failed",
      created_by: "admin-user",
      payload: {
        error:
          "Provider check failed; review credentials, permissions, account and network allowlist.",
        failureCode: "provider_code_bad_key",
      },
    });
    expect(JSON.stringify(row)).not.toContain("do-not-store");
    expect(JSON.stringify(row)).not.toContain("BAD_KEY); token");
  });

  it("fails closed with a generic error when telemetry cannot be persisted", async () => {
    const { db } = telemetryDb({ error: { message: "database internal detail" } });
    await expect(
      persistMiningProviderSnapshot(db, "admin-user", "antpool", "BTC", {}),
    ).rejects.toThrow(
      "Provider data was received but could not be saved to the mining database.",
    );
  });
});
