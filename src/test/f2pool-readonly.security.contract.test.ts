import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const functions = readFileSync(resolve(process.cwd(), "src/lib/f2pool.functions.ts"), "utf8");

describe("F2Pool read-only integration security contract", () => {
  it("requires an authenticated administrator before accessing provider data", () => {
    expect(functions).toMatch(/\.middleware\(\[requireSupabaseAuth\]\)/);
    expect(functions).toMatch(/context\.supabase\.rpc\("has_role"/);
    expect(functions).toMatch(/_role:\s*"admin"/);
    expect(functions).toMatch(/if \(roleError \|\| !isAdmin\) throw new Error\("Admin access required\."/);
  });

  it("keeps provider credentials server-side and never returns them", () => {
    expect(functions).toMatch(/process\.env\.F2POOL_API_TOKEN/);
    expect(functions).toMatch(/headers:\s*\{[\s\S]*?"F2P-API-SECRET": token/);
    expect(functions).not.toMatch(/F2POOL_API_TOKEN:\s*token/);
    expect(functions).not.toMatch(/apiToken:\s*token/);
    expect(functions).not.toMatch(/secret:\s*token/);
  });

  it("restricts the adapter to its explicit currency allowlist", () => {
    expect(functions).toMatch(/supportedCurrencies\s*=\s*\[[\s\S]*?"bitcoin"[\s\S]*?"nervos"/);
    expect(functions).toMatch(/if \(!supportedCurrencies\.includes\(data\.currency\)\)/);
  });

  it("uses provider reads only and disables estimated income fields", () => {
    expect(functions).toMatch(/f2poolRead\(\s*"assets\/balance"/);
    expect(functions).toMatch(/f2poolRead\(\s*"hash_rate\/info"/);
    expect(functions).toMatch(/f2poolRead\(\s*"hash_rate\/worker\/list"/);
    expect(functions).toMatch(/calculate_estimated_income:\s*false/);
    expect(functions).toMatch(/historical_total_income_outcome:\s*false/);
    expect(functions).not.toMatch(/f2poolWrite|f2poolWithdraw|payoutCrypto|sendTransaction/);
  });

  it("does not fabricate unsupported hashrate or worker metrics", () => {
    expect(functions).toMatch(/supportsHashrate\s*=\s*\["bitcoin",\s*"bitcoin-cash",\s*"litecoin"\]\.includes\(data\.currency\)/);
    expect(functions).toMatch(/hashrateAvailable =\s*supportsHashrate && isJsonRecord\(hashData\) && numeric\(hashData, "hash_rate"\) !== null/);
    expect(functions).toMatch(/workersAvailable\s*=\s*supportsHashrate\s*&&\s*Array\.isArray\(workersData\)/);
    expect(functions).toMatch(/currentHashrate:\s*numeric\(hashData,\s*"hash_rate"\)/);
    expect(functions).toMatch(/function isJsonRecord\(value: unknown\): value is JsonRecord/);
    expect(functions).toMatch(/balanceAvailable = isJsonRecord\(balanceData\) && numeric\(balanceData, "balance"\) !== null/);
    expect(functions).toMatch(/hashrateAvailable = supportsHashrate && isJsonRecord\(hashData\)/);
    expect(functions).toMatch(/balance:\s*balanceAvailable/);
    expect(functions).toMatch(/hashrate:\s*supportsHashrate \? hashrateAvailable : null/);
    expect(functions).toMatch(/workers:\s*supportsHashrate \? workersAvailable : null/);
    expect(functions).toMatch(/workerCount:\s*connectionStatus\.workers \? workers\.length : null/);
    expect(functions).toMatch(/onlineWorkers:\s*connectionStatus\.workers \? onlineWorkers : null/);
  });

  it("bounds provider requests and rejects failed or malformed responses", () => {
    expect(functions).toMatch(/signal:\s*AbortSignal\.timeout\(10_000\)/);
    expect(functions).toMatch(/cache:\s*"no-store"/);
    expect(functions).toMatch(/if \(!response\.ok\) throw new Error/);
    expect(functions).toMatch(/Array\.isArray\(payload\)/);
    expect(functions).toMatch(/data\.code !== undefined && data\.code !== 0 && data\.code !== "0"/);
  });

  it("does not log provider credentials or expose them through client environment variables", () => {
    expect(functions).not.toMatch(/console\.(?:log|warn|error)\([^\n]*\btoken\b/i);
    expect(functions).not.toMatch(/(?:VITE_|NEXT_PUBLIC_)[A-Z0-9_]*F2POOL[A-Z0-9_]*TOKEN/);
  });
});
