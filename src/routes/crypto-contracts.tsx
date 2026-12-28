import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, ExternalLink, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/site/PageHeader";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/crypto-contracts")({
  head: () =>
    pageHead(
      "Crypto Harvest Hub — Provider Connections",
      "Review provider options and connect your own eligible mining account.",
      "/crypto-contracts",
    ),
  component: CryptoProviderDirectoryPage,
});

const providers = [
  {
    name: "BitFuFu",
    url: "https://www.bitfufu.com/",
    product: "Hosted cloud hashrate and mining services",
  },
  {
    name: "Bitdeer",
    url: "https://www.bitdeer.com/",
    product: "Cloud hashrate and mining infrastructure services",
  },
  {
    name: "NiceHash",
    url: "https://www.nicehash.com/",
    product: "Hashpower marketplace and mining services",
  },
  {
    name: "Mining Rig Rentals",
    url: "https://www.miningrigrentals.com/",
    product: "Marketplace for mining rig rentals",
  },
];

function CryptoProviderDirectoryPage() {
  return (
    <>
      <PageHeader
        title="Crypto Harvest Hub — Provider Connections"
        subtitle="Members use and pay providers directly."
      />
      <main className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:py-14">
        <section className="rounded-2xl border border-primary/30 bg-primary/5 p-5 sm:p-7">
          <div className="flex items-center gap-2 textֻǱ˞