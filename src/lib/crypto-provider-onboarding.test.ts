import { readdirSync, readFileSync } from "node:fs";
import { extname, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const routePath = resolve(root, "src/routes/crypto-contracts.tsx");
const functionsPath = resolve(root, "src/lib/crypto-mining.functions.ts");
const routeSource = readFileSync(routePath, "utf8");
const functionsSource = readFileSync(functionsPath, "utf8");
const route = routeSource.replace(/\\s+/g, " ");

const ignoredDirectories = new Set([
  ".git",
  "node_modules",
  "dist",
  "build",
  "coverage",
  ".output",
  ".vercel",
  "android",
  "ios",
]);
const textExtensions = new Set([
  ".cjs",
  ".css",
  ".html",
  ".js",
  ".json",
  ".jsx",
  ".md",
  ".mjs",
  ".sql",
  ".toml",
  ".ts",
  ".tsx",
  ".yml",
  ".yaml",
]);

function findRetiredProviderReferences(directory: string): string[] {
  const matches: string[] = [];

  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!ignoredDirectories.has(entry.name)) {
        matches.push(...findRetiredProviderReferences(resolve(directory, entry.name)));
      }
      continue;
    }

    const filePath = resolve(directory, entry.name);
    if (
      !entry.isFile() ||
      relative(root, filePath) === "src/lib/crypto-provider-onboarding.test.ts" ||
      !textExtensions.has(extname(entry.name).toLowerCase())
    ) {
      continue;
    }

    const source = readFileSync(filePath, "utf8");
    const retiredNames = [
      ["Via", "BTC"].join(""),
      ["F2", "Pool"].join(""),
      ["Ant", "Pool"].join(""),
    ];
    if (retiredNames.some((name) => new RegExp(name, "i").test(source))) {
      matches.push(relative(root, filePath));
    }
  }

  return matches;
}

describe("Crypto Harvest Hub provider-direct onboarding safety", () => {
  it("lists retained provider candidates and Rwanda caveats", () => {
    expect(route).toContain("BitFuFu");
    expect(route).toContain("Bitdeer");
    expect(route).toContain("NiceHash");
    expect(route).toContain("Mining Rig Rentals");
    expect(route).toContain("Candidate only");
    expect(route).toContain("Rwanda eligibility");
    expect(route).toContain("not active integrations");
  });

  it("preserves read-only member mining request and payment history", () => {
    expect(route).toContain("My previous mining requests");
    expect(route).toContain("listMyMiningRequests");
    expect(route).toContain("Historical payment status");
    expect(route).toContain("my-crypto-mining-requests");
    expect(functionsSource).toContain('.eq("user_id", context.userId)');
  });

  it("scans the repository for references to retired mining providers", () => {
    expect(findRetiredProviderReferences(root)).toEqual([]);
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

  it("discloses verified net-profit commissions", () => {
    expect(route).toContain("verified, realized net mining profit");
    expect(route).toContain("15% platform, 5% referrer and 80%");
    expect(route).toContain("Buy any service only inside your own provider account");
  });
});
