import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const routePath = resolve(process.cwd(), "src/routes/crypto-contracts.tsx");
const functionsPath = resolve(process.cwd(), "src/lib/crypto-mining.functions.ts");
const adminPath = resolve(process.cwd(), "src/routes/crypto-mining-admin.tsx");
const ownerPanelPath = resolve(process.cwd(), "src/components/admin/OwnerPersonalMiningPanel.tsx");
const routeSource = readFileSync(routePath, "utf8");
const functionsSource = readFileSync(functionsPath, "utf8");
const adminSource = readFileSync(adminPath, "utf8");
const ownerPanelSource = readFileSync(ownerPanelPath, "utf8");
const admin = adminSource.replace(/\s+/g, " ");
const route = routeSource.replace(/\s+/g, " ");

describe("Crypto Harvest Hub provider-direct onboarding safety", () => {
  it("lists retained provider candidates and Rwanda caveats", () => {
    expect(route).toContain("BitFuFu");
    expect(route).toContain("Bitdeer");
    expect(route).toContain("NiceHash");
    expect(route).toContain("Mining Rig Rentals");
    expect(route).toContain("Candidate only");
    expect(route).toContain(
      "Provider candidates only; member account linking and live rewards are not enabled.",
    );
    expect(route).not.toContain("connect your own eligible mining account");
    expect(route).toContain("Rwanda eligibility");
    expect(route).toContain("not active integrations");
    expect(route).toContain("Rwanda eligibility, member API linking");
    expect(route).toContain("and live payouts are also unverified.");
    expect(route).toContain("KYC is mandatory for NiceHash users");
    expect(route).toContain("API v2 private account actions require each account's API key");
    expect(route).toContain("Read provider policy");
    expect(route).toContain("Rwanda regulatory checkpoint");
    expect(route).toContain("Law No. 023/2026");
    expect(route).toContain("Confirm that each member can use an individual direct account before");
    expect(route).toContain("enabling this provider.");
    expect(route).toContain("Testnet is not real mining");
  });

  it("preserves read-only member mining request and payment history", () => {
    expect(route).toContain("My previous mining requests");
    expect(route).toContain("listMyMiningRequests");
    expect(route).toContain("Historical payment status");
    expect(route).toContain("my-crypto-mining-requests");
    expect(functionsSource).toContain('.eq("user_id", context.userId)');
  });

  it("exposes exactly the four approved provider candidates", () => {
    const providerBlock = routeSource.match(/const providers = \[([\s\S]*?)\n\];/)?.[1] ?? "";
    const providerNames = [...providerBlock.matchAll(/name: "([^"]+)"/g)].map((match) => match[1]);
    expect(providerNames).toEqual(["BitFuFu", "Bitdeer", "NiceHash", "Mining Rig Rentals"]);
    expect(providerNames).toHaveLength(4);
  });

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

  it("does not expose the disabled agency-mediated self-purchase workflow to admins", () => {
    expect(adminSource).toContain("Member-owned provider model");
    expect(adminSource).toContain(
      "Members must open and fund their own provider accounts directly.",
    );
    expect(admin).toContain(
      "Provider account linking, written Rwanda eligibility, live hashrate verification and provider-authenticated member payouts are not yet enabled.",
    );
    expect(adminSource).not.toContain("Admin self-purchase — mining contracts");
    expect(adminSource).not.toContain("Submit my mining purchase request");
    expect(adminSource).not.toContain("admin-own-mining-offers");
  });

  it("keeps legacy agency-managed contract, payment and activation writes disabled", () => {
    const writeExports = [
      ["export const createMiningContract", "export const reviewMiningContract"],
      ["export const reviewMiningContract", "export const reviewMiningPurchaseRequest"],
      ["export const reviewMiningPurchaseRequest", "export const reviewMiningPayment"],
      ["export const reviewMiningPayment", "export const updateMiningContractLifecycle"],
      ["export const updateMiningContractLifecycle", "const ownerMiningDeviceInput"],
    ];

    for (const [startMarker, endMarker] of writeExports) {
      const start = functionsSource.indexOf(startMarker);
      const end = functionsSource.indexOf(endMarker, start + startMarker.length);
      expect(start).toBeGreaterThanOrEqual(0);
      expect(end).toBeGreaterThan(start);
      const endpoint = functionsSource.slice(start, end);
      expect(endpoint).toContain(".handler(async () => {");
      expect(endpoint).toContain("throw new Error(");
      expect(endpoint).not.toContain(".insert(");
      expect(endpoint).not.toContain(".update(");
    }
  });

  it("discloses verified net-profit commissions", () => {
    expect(route).toContain("verified, realized net mining profit");
    expect(route).toContain("15% platform, 5% referrer and 80%");
    expect(route).toContain("Buy any service only inside your own provider account");
  });

  it("opens official provider links with safe external-link attributes", () => {
    const providerUrls = [
      "https://www.bitfufu.com/",
      "https://www.bitdeer.com/",
      "https://www.nicehash.com/",
      "https://www.miningrigrentals.com/",
      "https://help.bitfufu.com/en/article/mining-pool-output-and-payment-rules-10x0ttu/",
      "https://bitdeersupport.zendesk.com/hc/en-us/articles/4407184504077-Who-can-t-use-our-service-at-the-moment",
      "https://www.miningrigrentals.com/helpcenter/User-Account/123",
      "https://www.cma.rw/fileadmin/user_upload/law_regulating_virtual_asset_business.pdf",
    ];

    for (const url of providerUrls) {
      expect(routeSource).toContain(url);
    }

    expect(route).toContain('target="_blank"');
    expect(route).toContain('rel="noopener noreferrer"');
    expect(routeSource).not.toContain('href="http://');
  });

  it("fails closed until owner personal payouts have an independent reviewer", () => {
    const start = functionsSource.indexOf("export const reviewOwnerMiningPayoutEvidence");
    const end = functionsSource.indexOf("export const getMyMiningMembership", start);
    expect(start).toBeGreaterThanOrEqual(0);
    expect(end).toBeGreaterThan(start);
    const endpoint = functionsSource.slice(start, end);
    expect(endpoint).toContain("Independent reviewer workflow is not configured");
    expect(endpoint).not.toContain(".update(");
    expect(endpoint).not.toContain(".insert(");
    expect(ownerPanelSource).toContain("Awaiting independent reviewer");
    expect(ownerPanelSource).not.toContain("Confirm verified payout");
  });
});
