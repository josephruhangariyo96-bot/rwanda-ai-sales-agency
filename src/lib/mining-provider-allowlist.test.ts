import { describe, expect, it } from "vitest";
import { MINING_PROVIDER_ALLOWLIST } from "./mining-provider-allowlist";

describe("Crypto Harvest Hub provider allowlist", () => {
  it("contains exactly the four retained member-owned provider candidates", () => {
    expect(MINING_PROVIDER_ALLOWLIST).toEqual([
      "BitFuFu",
      "Bitdeer",
      "NiceHash",
      "Mining Rig Rentals",
    ]);
    expect(new Set(MINING_PROVIDER_ALLOWLIST).size).toBe(4);
  });

  it("is immutable at runtime", () => {
    expect(Object.isFrozen(MINING_PROVIDER_ALLOWLIST)).toBe(true);
  });

  it("does not re-enable retired providers", () => {
    expect(MINING_PROVIDER_ALLOWLIST).not.toContain("ViaBTC");
    expect(MINING_PROVIDER_ALLOWLIST).not.toContain("F2Pool");
    expect(MINING_PROVIDER_ALLOWLIST).not.toContain("AntPool");
  });
});
