import { describe, expect, it } from "vitest";
import { signPoolTelemetryIngestRequest } from "../../supabase/functions/_shared/sign-pool-telemetry-ingest";

const payload = {
  watcher_id: "123e4567-e89b-42d3-a456-426614174000",
  event_id: "123e4567-e89b-42d3-a456-426614174001",
  source_url: "https://www.f2pool.com/mining-user-btc/opaqueWatcherKey",
  hashrate: 123.4,
  hashrate_unit: "TH/s",
  active_workers: 2,
  provider_reported_unpaid_amount: null,
  provider_reported_asset: null,
  provider_payout_status: null,
  source_observed_at: "2026-12-07T09:00:00.000Z",
};

describe("pool telemetry ingestion HMAC signer", () => {
  it("signs the exact raw body with timestamp prefix", async () => {
    const signed = await signPoolTelemetryIngestRequest(payload, "s".repeat(40), 1_797_053_400_000);
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode("s".repeat(40)),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"],
    );
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      Uint8Array.from(signed.headers["x-chh-signature"].match(/.{2}/g)!, (byte) => Number.parseInt(byte, 16)),
      new TextEncoder().encode(signed.headers["x-chh-timestamp"] + "." + signed.body),
    );
    expect(valid).toBe(true);
    expect(JSON.parse(signed.body)).toEqual(payload);
    expect(signed.headers["x-chh-timestamp"]).toBe("1797053400");
  });

  it("rejects short secrets and invalid timestamps", async () => {
    await expect(signPoolTelemetryIngestRequest(payload, "short", 1_797_053_400_000)).rejects.toThrow("ingest_secret_invalid");
    await expect(signPoolTelemetryIngestRequest(payload, "s".repeat(40), Number.NaN)).rejects.toThrow("timestamp_invalid");
  });

  it("does not return or mutate the secret", async () => {
    const secret = "private-ingest-secret-".padEnd(40, "x");
    const signed = await signPoolTelemetryIngestRequest(payload, secret, 1_797_053_400_000);
    expect(JSON.stringify(signed)).not.toContain(secret);
    expect(signed.headers["x-chh-signature"]).toHaveLength(64);
  });
});
