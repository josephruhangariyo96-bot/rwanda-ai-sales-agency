import { describe, expect, it } from "vitest";
import {
  assertMiningRigRentalsReadOnlyPermissions,
  assertNiceHashReadOnlyPermissions,
  MINING_PROVIDER_READINESS,
} from "./crypto-provider-readonly-permissions";

describe("member-owned mining provider read-only permission guards", () => {
  it("keeps providers unavailable until their integration gates are met", () => {
    expect(MINING_PROVIDER_READINESS.BitFuFu.state).toBe("unavailable");
    expect(MINING_PROVIDER_READINESS.Bitdeer.state).toBe("unavailable");
    expect(MINING_PROVIDER_READINESS.NiceHash.state).toBe("connected_unverified");
    expect(MINING_PROVIDER_READINESS["Mining Rig Rentals"].state).toBe("unavailable");
  });

  it("accepts only the NiceHash VMDS permission", () => {
    expect(() => assertNiceHashReadOnlyPermissions(["VMDS"])).not.toThrow();
    expect(() => assertNiceHashReadOnlyPermissions([" vmds "])).not.toThrow();
    expect(() => assertNiceHashReadOnlyPermissions(["   "])).toThrow();
    expect(() => assertNiceHashReadOnlyPermissions(["VMDS", "WIFU"])).toThrow();
    expect(() => assertNiceHashReadOnlyPermissions(["VMDS", "VHOR"])).toThrow();
    expect(() => assertNiceHashReadOnlyPermissions(["VMDS", "MARI"])).toThrow();
    expect(() => assertNiceHashReadOnlyPermissions(["UNKNOWN"])).toThrow();
    expect(() => assertNiceHashReadOnlyPermissions([])).toThrow();
  });

  it("accepts Mining Rig Rentals keys only when every spend/control flag is explicitly no", () => {
    expect(() =>
      assertMiningRigRentalsReadOnlyPermissions({
        withdraw: "no",
        rent: "no",
        rigs: "no",
      }),
    ).not.toThrow();

    expect(() =>
      assertMiningRigRentalsReadOnlyPermissions({
        withdraw: "yes",
        rent: "no",
        rigs: "no",
      }),
    ).toThrow();
    expect(() =>
      assertMiningRigRentalsReadOnlyPermissions({
        withdraw: "no",
        rent: "yes",
        rigs: "no",
      }),
    ).toThrow();
    expect(() =>
      assertMiningRigRentalsReadOnlyPermissions({
        withdraw: "no",
        rent: "no",
        rigs: "yes",
      }),
    ).toThrow();
    expect(() =>
      assertMiningRigRentalsReadOnlyPermissions({
        withdraw: "unknown",
        rent: "no",
        rigs: "no",
      } as never),
    ).toThrow();
  });
});
