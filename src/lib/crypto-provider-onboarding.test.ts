import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const routePath = resolve(process.cwd(), "src/routes/crypto-contracts.tsx");
const functionsPath = resolve(process.cwd(), "src/lib/crypto-mining.functions.ts");
const discoveryPath = resolve(process.cwd(), "src/routes/api.crypto-opportunity-discovery.ts");
const routeSource = readFileSync(routePath, "utf8");
const functionsSource = readFileSync(functionsPath, "utf8");
const discoverySource = readFileSync(discoveryPath, "utf8");
const route = routeSource.replace(/\\s+/g, " ");

describe("Crypto Harvest Hub provider-direct onboarding safety", () => {
  it(
    "lists retained provider candidates and makes Rwanda availability caveats explicit",
    () => {
      expect(route).toContain("BitFuFu");
      expect(route).toContain("Bitdeer");
      expect(route).toContain("NiceHash");
      expect(route).toContain("Mining Rig Rentals");
      expect(route).toMatch(/Candidate\\s+only/);
      expect(route).toMatch(
        /Rwanda eligibility[\\s\\S]*not yet been independently confirmed/,
      );
      expect(route).toMatch(/not active\\s+integrations/);
    },
  );

  it("preserves read-only member mining request and payment history", () => {
    expect(route).toContain("My previous mining requests");
    expect(route).toContain("listMyMiningRequests");
    expect(route).toContain("Historical payment status");
    expect(route).toContain("my-crypto-mining-requests");
    expect(functionsSource).toContain('.eq("user_id", context.userId)');
  });

  it(
    "excludes retired pool providers from the active discovery monitor and member route",
    () => {
      for (const retiredName of ["ViaBTC", "F2Pool", "AntPool"]) {
        expect(routeSource).not.toContain(retiredName);
        expect(functionsSource).not.toContain(retiredName);
        expect(discoverySource).not.toContain(retiredName);
      }
      expect(discoverySource).not.toContain("viabtc.com");
      expect(discoverySource).not.toContain("f2pool.com");
      expect(discoverySource).not.toContain("antpool.com");
    },
  );

  it("does not simulate mining activity", () => {
    expect(route).toContain("No hashrate, reward or balance is simulated");
  });

  it("fails closed on agency-mediated mining actions", () => {
    const purchase = functionsSource.indexOf("export const createMiningPurchaseRequest");
    const payment = functionsSource.indexOf("export const submitMiningPaymentProof");
    const admin = functionsSource.indexOf("export const listAdminMiningData");
    expect(purchase).toBeGreaterThanOrEqual(0);
    expect(payment).toBeGreaterThan(purchase);
    expect(admin).toBeGreaterThan(payment);
    const purchaseHandler = functionsSource.slice(purchase, payment);
    const paymentHandler = functionsSource.slice(payment, admin);
    expect(purchaseHandler).toContain("Agency-mediated mining purchases are disabled");
    expect(paymentHandler).toContain("Agency mining-contract payment collection is disabled");
    expect(purchaseHandler).not.toContain(".insert(");
    expect(paymentHandler).not.toContain(".insert(");
  });

  it("discloses verified net-profit commissions and direct provider purchases", () => {
    expect(route).toContain("verified, realized net mining profit");
    expect(route).toContain("15% platform, 5% referrer and 80%");
    expect(route).toMatch(/Buy any service\\s+only inside your own provider account/);
  });
});
