import { describe, expect, it } from "vitest";

import { getLocalActivityDate } from "@/lib/crypto-activity-date";

describe("getLocalActivityDate", () => {
  it("uses the member device timezone instead of the UTC calendar date", () => {
    const instant = new Date("2026-12-24T22:30:00.000Z");

    expect(getLocalActivityDate(instant, "Africa/Kigali")).toBe("2026-12-25");
    expect(getLocalActivityDate(instant, "UTC")).toBe("2026-12-24");
  });

  it("handles timezones west of UTC around local midnight", () => {
    const instant = new Date("2026-12-24T02:30:00.000Z");

    expect(getLocalActivityDate(instant, "America/Los_Angeles")).toBe("2026-12-23");
  });
});
