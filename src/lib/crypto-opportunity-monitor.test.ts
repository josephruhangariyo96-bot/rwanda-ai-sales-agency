import { readFileSync } from "node:fs";
import { resolve } from "node:path";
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

describe("scheduled crypto opportunity discovery sources", () => {
  it("does not scan retired mining providers", () => {
    const route = readFileSync(
      resolve(
        process.cwd(),
        "src/routes/api.crypto-opportunity-discovery.ts",
      ),
      "utf8",
    );

    for (const retiredProvider of [
      "ViaBTC",
      "F2Pool",
      "AntPool",
    ]) {
      expect(route).not.toContain(retiredProvider);
    }
    for (const retiredDomain of [
      "viabtc.com",
      "f2pool.com",
      "antpool.com",
    ]) {
      expect(route).not.toContain(retiredDomain);
    }
  });
});
