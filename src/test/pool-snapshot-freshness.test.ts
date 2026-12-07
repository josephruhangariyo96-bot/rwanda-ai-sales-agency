import { describe, expect, it } from "vitest";
import { getPoolSnapshotAge } from "@/lib/pool-snapshot-freshness";

describe("getPoolSnapshotAge", () => {
  const now = Date.parse("2026-12-07T10:00:00.000Z");

  it("labels snapshots fetched within 24 hours as recent", () => {
    expect(getPoolSnapshotAge("2026-12-06T10:00:00.000Z", now)).toBe("recent");
    expect(getPoolSnapshotAge("2026-12-07T09:59:00.000Z", now)).toBe("recent");
  });

  it("labels snapshots older than 24 hours as older", () => {
    expect(getPoolSnapshotAge("2026-12-06T09:59:59.000Z", now)).toBe("older");
  });

  it("rejects missing, invalid and implausibly future timestamps", () => {
    expect(getPoolSnapshotAge(null, now)).toBe("invalid");
    expect(getPoolSnapshotAge("not-a-date", now)).toBe("invalid");
    expect(getPoolSnapshotAge("2026-12-07T10:06:00.000Z", now)).toBe("invalid");
  });
});
