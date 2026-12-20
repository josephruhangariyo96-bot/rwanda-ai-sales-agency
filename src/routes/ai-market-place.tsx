import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/ai-market-place")({
  beforeLoad: () => {
    throw redirect({ to: "/ai-market" });
  },
});
