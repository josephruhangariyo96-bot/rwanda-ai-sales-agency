import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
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

  it("does not schedule retired mining providers for discovery checks", () => {
    const routeSource = readFileSync(
      "src/routes/api.crypto-opportunity-discovery.ts",
      "utf8",
    );

    expect(routeSource).not.toContain("ViaBTC");
    expect(routeSource).not.toContain("F2Pool");
    expect(routeSource).not.toContain("AntPool");
  });
});
