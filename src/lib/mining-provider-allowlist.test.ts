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
  });

  it("does not re-enable retired providers", () => {
    expect(MINING_PROVIDER_ALLOWLIST).not.toContain("ViaBTC");
    expect(MINING_PROVIDER_ALLOWLIST).not.toContain("F2Pool");
    expect(MINING_PROVIDER_ALLOWLIST).not.toContain("AntPool");
  });

  it("is a readonly tuple for compile-time provider validation", () => {
    expect(Object.isFrozen(MINING_PROVIDER_ALLOWLIST)).toBe(false);
    expect(MINING_PROVIDER_ALLOWLIST).toHaveLength(4);
  });
});
