import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const routeSource = readFileSync(new URL("../routes/crypto-contracts.tsx", import.meta.url), "utf8");
const functionsSource = readFileSync(new URL("./crypto-mining.functions.ts", import.meta.url), "utf8");

describe("Crypto Harvest Hub provider-direct onboarding safety", () => {
  it("shows only the retained provider candidates with explicit Rwanda eligibility caveats", () => {
    for (const provider of ["BitFuFu", "Bitdeer", "NiceHash", "Mining Rig Rentals"]) {
      expect(routeSource).toContain(provider);
    }

    expect(routeSource).toContain("Candidate only");
    expect(routeSource).toContain("Rwanda eligibility");
    expect(routeSource).toContain("not active integrations");
    expect(routeSource).toContain("Provider account linking, live order creation, mining telemetry and payouts are not");
    expect(routeSource).toContain("No hashrate, reward or balance is simulated");
  });

  it("does not reintroduce providers that the owner excluded", () => {
    for (const excludedProvider of ["ViaBTC", "F2Pool", "AntPool"]) {
      expect(routeSource).not.toContain(excludedProvider);
      expect(functionsSource).not.toContain(excludedProvider);
    }
  });

  it("fails closed on agency-mediated mining purchase and payment endpoints", () => {
    const purchaseStart = functionsSource.indexOf("export const createMiningPurchaseRequest");
    const paymentStart = functionsSource.indexOf("export const submitMiningPaymentProof");
    const adminStart = functionsSource.indexOf("export const listAdminMiningData");

    expect(purchaseStart).toBeGreaterThanOrEqual(0);
    expect(paymentStart).toBeGreaterThan(purchaseStart);
    expect(adminStart).toBeGreaterThan(paymentStart);

    const purchaseHandler = functionsSource.slice(purchaseStart, paymentStart);
    const paymentHandler = functionsSource.slice(paymentStart, adminStart);

    expect(purchaseHandler).toContain("Agency-mediated mining purchases are disabled");
    expect(paymentHandler).toContain("Agency mining-contract payment collection is disabled");
    expect(purchaseHandler).not.toContain(".insert(");
    expect(paymentHandler).not.toContain(".insert(");
  });

  it("keeps provider-direct member payments and verified-profit-only commission disclosures", () => {
    expect(routeSource).toContain("Buy any service only inside your own provider account");
    expect(routeSource).toContain("verified, realized net mining profit");
    expect(routeSource).toContain("15% platform, 5% referrer and 80%");
  });
});
