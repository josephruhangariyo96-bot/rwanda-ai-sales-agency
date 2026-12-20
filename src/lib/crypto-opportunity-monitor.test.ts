import { describe, expect, it } from "vitest";
import { countIncompleteSourceChecks } from "@/lib/crypto-opportunity-monitor";

describe("countIncompleteSourceChecks", () => {
  it("counts redirects as incomplete rather than successful checks", () => {
    expect(
      countIncompleteSourceChecks([
        { status: "reachable" },
        { status: "redirected" },
        { status: "unreachable" },
        { status: "error" },
      ]),
    ).toBe(3);
  });

  it("reports a complete run only when every official source is reachable", () => {
    expect(
      countIncompleteSourceChecks([
        { status: "reachable" },
        { status: "reachable" },
      ]),
    ).toBe(0);
  });
});
