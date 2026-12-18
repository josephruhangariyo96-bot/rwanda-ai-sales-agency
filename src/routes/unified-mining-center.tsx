import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/unified-mining-center")({
  beforeLoad: () => {
    throw redirect({ to: "/crypto-contracts" });
  },
});
