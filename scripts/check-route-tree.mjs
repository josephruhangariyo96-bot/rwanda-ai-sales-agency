import { readFileSync } from "node:fs";

const source = readFileSync("src/routeTree.gen.ts", "utf8");

const requiredEntries = [
  "'/wallet': typeof AuthenticatedWalletRoute",
  "'/crypto-mining-admin': typeof AuthenticatedCryptoMiningAdminRoute",
  "'/wallet': {",
  "'/crypto-mining-admin': {",
  "const AuthenticatedRouteRouteChildren: AuthenticatedRouteRouteChildren",
  "AuthenticatedWalletRoute: AuthenticatedWalletRoute",
  "AuthenticatedCryptoMiningAdminRoute: AuthenticatedCryptoMiningAdminRoute",
];

const missing = requiredEntries.filter((entry) => !source.includes(entry));

if (missing.length > 0) {
  console.error("Generated TanStack route tree is missing required authenticated routes:");
  for (const entry of missing) console.error(`- ${entry}`);
  console.error("Regenerate routeTree.gen.ts using the TanStack Vite plugin; do not hand-edit it.");
  process.exit(1);
}

console.log("Generated TanStack route tree includes /wallet and /crypto-mining-admin.");
