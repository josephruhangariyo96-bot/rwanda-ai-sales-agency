import { readFileSync } from "node:fs";
import { build } from "vite";

// TanStack Start generates routeTree.gen.ts through its Vite plugin. Run the
// generator/build first so this guard never validates a stale generated file.
await build();

const source = readFileSync("src/routeTree.gen.ts", "utf8");

function interfaceBody(name) {
  const pattern = `(?:export )?interface ${name} \\{([\\s\\S]*?)\\n\\}`;
  const match = source.match(new RegExp(pattern));
  if (!match) {
    console.error(`Generated route tree is missing interface ${name}.`);
    process.exitCode = 1;
    return "";
  }
  return match[1];
}

// These are file-based routes at src/routes/*.tsx. The Vite build regenerates
// them as top-level route identifiers (not children of an old auth layout).
const requiredRoutes = [
  // Public navigation destinations must exist in every generated route map.
  { path: "/ai-market", route: "AiMarketRoute" },
  { path: "/ai-world-studio", route: "AiWorldStudioRoute" },
  { path: "/business-hub", route: "BusinessHubRoute" },
  { path: "/crypto-contracts", route: "CryptoContractsRoute" },
  { path: "/crypto-harvest-hub", route: "CryptoHarvestHubRoute" },
  { path: "/cryptocurrency", route: "CryptocurrencyRoute" },
  { path: "/daily-morning", route: "DailyMorningRoute" },
  { path: "/jobs-careers", route: "JobsCareersRoute" },
  { path: "/mining-memberships", route: "MiningMembershipsRoute" },
  { path: "/unified-mining-center", route: "UnifiedMiningCenterRoute" },
  // Authenticated destinations must also remain registered.
  { path: "/admin", route: "AdminRoute" },
  { path: "/crypto", route: "CryptoRoute" },
  { path: "/crypto-admin", route: "CryptoAdminRoute" },
  { path: "/crypto-mining-admin", route: "CryptoMiningAdminRoute" },
  { path: "/wallet", route: "WalletRoute" },
];

const requiredMaps = ["FileRoutesByFullPath", "FileRoutesByTo", "FileRoutesById"];
const missing = [];

for (const mapName of requiredMaps) {
  const body = interfaceBody(mapName);
  for (const { path, route } of requiredRoutes) {
    const entry = `'${path}': typeof ${route}`;
    if (!body.includes(entry)) {
      missing.push(`${mapName}: ${entry}`);
    }
  }
}

if (missing.length > 0) {
  console.error("Generated TanStack route tree is missing required route registrations:");
  for (const entry of missing) {
    console.error(`- ${entry}`);
  }
  console.error("Do not hand-edit generated output; fix the file-based route definitions.");
  process.exit(1);
}

console.log("Generated TanStack route tree registers all required routes in every route map.");
