import { readFileSync } from "node:fs";

const routeTreePath = "src/routeTree.gen.ts";
const source = readFileSync(routeTreePath, "utf8");

const requiredTypeEntries = [
  ["FileRoutesByFullPath", "'/wallet': typeof AuthenticatedWalletRoute"],
  ["FileRoutesByFullPath", "'/crypto-mining-admin': typeof AuthenticatedCryptoMiningAdminRoute"],
  ["FileRoutesByTo", "'/wallet': typeof AuthenticatedWalletRoute"],
  ["FileRoutesByTo", "'/crypto-mining-admin': typeof AuthenticatedCryptoMiningAdminRoute"],
];

function getInterface(name) {
  const match = source.match(
    new RegExp(`export interface ${name} \\{([\\s\\S]*?)\\n\\}`),
  );
  return match?.[1] ?? "";
}

const missing = [];

for (const [interfaceName, expected] of requiredTypeEntries) {
  if (!getInterface(interfaceName).includes(expected)) {
    missing.push(`${interfaceName}: ${expected}`);
  }
}

const routePathMap =
  source.match(/interface FileRoutesByPath \\{([\\s\\S]*?)\\n  \\}\\n\\}/)?.[1] ?? "";

for (const path of ["/wallet", "/crypto-mining-admin"]) {
  if (!routePathMap.includes(`'${path}': {`)) {
    missing.push(`FileRoutesByPath: ${path}`);
  }
}

const childMap =
  source.match(
    /const AuthenticatedRouteRouteChildren: AuthenticatedRouteRouteChildren = \\{([\\s\\S]*?)\\n\\}/,
  )?.[1] ?? "";

for (const routeName of [
  "AuthenticatedWalletRoute: AuthenticatedWalletRoute",
  "AuthenticatedCryptoMiningAdminRoute: AuthenticatedCryptoMiningAdminRoute",
]) {
  if (!childMap.includes(routeName)) {
    missing.push(`authenticated child map: ${routeName}`);
  }
}

if (missing.length > 0) {
  console.error("Generated TanStack route tree is missing required authenticated routes:");
  for (const item of missing) console.error(`- ${item}`);
  console.error("Fix the route configuration and regenerate routeTree.gen.ts with the TanStack Vite plugin.");
  process.exit(1);
}

console.log("Generated TanStack route tree includes /wallet and /crypto-mining-admin in all required maps.");
