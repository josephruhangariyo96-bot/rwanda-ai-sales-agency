import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const routeSource = readFileSync(
  new URL("../routes/crypto-contracts.tsx", import.meta.url),
  "utf8",
);
const functionsSource = readFileSync(
  new URL("./crypto-mining.functions.ts", import.meta.url),
  "utf8",
);
const normalizedRouteSource = routeSource.replace(/\s+/g, " ");

describe("Crypto Harvest Hub provider-direct onboarding safety", () => {
  it("lists retained provider candidates", () => {
    expect(normalizedRouteSource).toContain("BitFuFu");
    expect(normalizedRouteSource).toContain("Bitdeer");
    expect(normalizedRouteSource).toContain("NiceHash");
    expect(normalizedRouteSource).toContain("Mining Rig Rentals");
    expect(normalizedRouteSource).toContain("Candidate only");
    expect(normalizedRouteSource).toContain("Rwanda eligibility");
  });

  it("does not list excluded providers", () => {
    for (const provider of ["ViaBTC", "F2Pool", "AntPool"]) {
      expect(routeSource).not.toContain(provider);
      expect(functionsSource).not.toContain(provider);
    }
  });

  it("does not claim live linking, telemetry or payouts", () => {
    expect(normalizedRouteSource).toContain("not active integrations");
    expect(normalizedRouteSource).toContain("Rwanda eligibility");
    expect(normalizedRouteSource).toContain(
      "No hashrate, reward or balance is simulated",
    );
  });

  it("fails closed on agency-mediated purchase and payment", () => {
    const purchaseStart = functionsSource.indexOf(
      "export const createMiningPurchaseRequest",
    );
    const paymentStart = functionsSource.indexOf(
      "export const submitMiningPaymentProof",
    );
    const adminStart = functionsSource.indexOf(
      "export const listAdminMiningData",
    );

    expect(purchaseStart).toBeGreaterThanOrEqual(0);
    expect(paymentStart).toBeGreaterThan(purchaseStart);
    expect(adminStart).toBeGreaterThan(paymentStart);

    const purchaseHandler = functionsSource.slice(purchaseStart, paymentStart);
    const paymentHandler = functionsSource.slice(paymentStart, adminStart);

    expect(purchaseHandler).toContain("Agency-mediated mining purchases are disabled");
    expect(paymentHandler).toContain(
      "Agency mining-contract payment collection is disabled",
    );
    expect(purchaseHandler).not.toContain(".insert(");
    expect(paymentHandler).not.toContain(".insert(");
  });

  it("discloses verified realized net profit commission rules", () => {
    expect(normalizedRouteSource).toContain("verified, realized net mining profit");
    expect(normalizedRouteSource).toContain("15% platform, 5% referrer and 80%");
  });

  it("requires members to pay inside their own provider account", () => {
    expect(normalizedRouteSource).toContain(
      "Buy any service only inside your own provider account",
    );
  });
});
