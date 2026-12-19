import { readFileSync } from "node:fs";
import { build } from "vite";

// TanStack Start generates routeTree.gen.ts through its Vite plugin. Run the
// generator/build first so this guard never validates a stale generated file.
await build();

const source = readFileSync("src/routeTree.gen.ts", "utf8");

function interfaceBody(name) {
  const match = source.match(new RegExp(`(?:export )?interface ${name} \\{([\\s\\S]*?)\\n\\}`));
  if (!match) {
    console.error(`Generated route tree is missing interface ${name}.`);
    process.exitCode = 1;
    return "";
  }
  return match[1];
}

const requiredMaps = [
  {
    name: "FileRoutesByFullPath",
    entries: [
      "'/wallet': typeof AuthenticatedWalletRoute",
      "'/crypto-mining-admin': typeof AuthenticatedCryptoMiningAdminRoute",
    ],
  },
  {
    name: "FileRoutesByTo",
    entries: [
      "'/wallet': typeof AuthenticatedWalletRoute",
      "'/crypto-mining-admin': typeof AuthenticatedCryptoMiningAdminRoute",
    ],
  },
  {
    name: "FileRoutesById",
    entries: [
      "'/_authenticated/wallet': typeof AuthenticatedWalletRoute",
      "'/_authenticated/crypto-mining-admin': typeof AuthenticatedCryptoMiningAdminRoute",
    ],
  },
  {
    name: "AuthenticatedRouteRouteChildren",
    entries: [
      "AuthenticatedWalletRoute: typeof AuthenticatedWalletRoute",
      "AuthenticatedCryptoMiningAdminRoute: typeof AuthenticatedCryptoMiningAdminRoute",
    ],
  },
];

const missing = [];
for (const map of requiredMaps) {
  const body = interfaceBody(map.name);
  for (const entry of map.entries) {
    if (!body.includes(entry)) {
      missing.push(`${map.name}: ${entry}`);
    }
  }
}

if (missing.length > 0) {
  console.error(
    "Generated TanStack route tree is missing required authenticated route registrations:",
  );
  for (const entry of missing) {
    console.error(`- ${entry}`);
  }
  console.error(
    "TanStack Vite generation did not register the required routes; do not hand-edit generated output.",
  );
  process.exit(1);
}

console.log(
  "Generated TanStack route tree consistently registers /wallet and /crypto-mining-admin in all route maps.",
);
