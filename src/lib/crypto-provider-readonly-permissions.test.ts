import { describe, expect, it } from "vitest";
import {
  assertMiningRigRentalsReadOnlyPermissions,
  assertNiceHashReadOnlyPermissions,
  MINING_PROVIDER_READINESS,
} from "./crypto-provider-readonly-permissions";

describe("member-owned mining provider read-only permission guards", () => {
  it(
    "keeps providers unavailable until their integration gates are met",
    () => {
      expect(MINING_PROVIDER_READINESS.BitFuFu.state).toBe("unavailable");
      expect(MINING_PROVIDER_READINESS.Bitdeer.state).toBe("unavailable");
      expect(MINING_PROVIDER_READINESS.NiceHash.state).toBe("not_connected");
      expect(MINING_PROVIDER_READINESS["Mining Rig Rentals"].state).toBe(
        "unavailable",
      );
    },
  );

  it("accepts only the NiceHash VMDS permission", () => {
    expect(() => assertNiceHashReadOnlyPermissions(["VMDS"])).not.toThrow();
    expect(() => assertNiceHashReadOnlyPermissions([" vmds "])).not.toThrow();
    expect(() => assertNiceHashReadOnlyPermissions(["   "])).toThrow();
    expect(() =>
      assertNiceHashReadOnlyPermissions(["VMDS", "WIFU"]),
    ).toThrow();
    expect(() =>
      assertNiceHashReadOnlyPermissions(["VMDS", "VHOR"]),
    ).toThrow();
    expect(() =>
      assertNiceHashReadOnlyPermissions(["VMDS", "MARI"]),
    ).toThrow();
    expect(() => assertNiceHashReadOnlyPermissions(["UNKNOWN"])).toThrow();
    expect(() => assertNiceHashReadOnlyPermissions([])).toThrow();
  });

  it(
    "requires MRR read-only rigs access and disables spending permissions",
    () => {
      expect(() =>
        assertMiningRigRentalsReadOnlyPermissions({
          withdraw: "no",
          rent: "no",
          rigs: "read",
        }),
      ).not.toThrow();

      expect(() =>
        assertMiningRigRentalsReadOnlyPermissions({
          withdraw: "no",
          rent: "no",
          rigs: "no",
        }),
      ).toThrow();

      expect(() =>
        assertMiningRigRentalsReadOnlyPermissions({
          withdraw: "yes",
          rent: "no",
          rigs: "read",
        }),
      ).toThrow();

      expect(() =>
        assertMiningRigRentalsReadOnlyPermissions({
          withdraw: "no",
          rent: "yes",
          rigs: "read",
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
          rigs: "read",
        } as never),
      ).toThrow();
    },
  );
});
