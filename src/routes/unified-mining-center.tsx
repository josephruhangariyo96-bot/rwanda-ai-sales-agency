import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Check, Copy, Gift, Pickaxe, ShieldCheck, UserRound, Wallet } from "lucide-react";
import { PageHeader } from "@/components/site/PageHeader";
import { pageHead } from "@/lib/seo";

const items = [
  {
    title: "Mining rentals & contracts",
    description: "Review verified providers, fees and payout terms.",
    href: "/crypto-contracts",
    action: "Review offers",
    icon: Pickaxe,
  },
  {
    title: "Free opportunities",
    description: "Explore free learning, faucets, testnets and campaigns.",
    href: "/crypto-harvest-hub",
    action: "Explore opportunities",
    icon: Gift,
  },
  {
    title: "Mining memberships",
    description: "Review membership access and duration.",
    href: "/mining-memberships",
    action: "View memberships",
    icon: ShieldCheck,
  },
  {
    title: "Member mining account",
    description: "Review requests, settlements and withdrawal status.",
    href: "/crypto",
    action: "Open member account",
    icon: UserRound,
  },
  {
    title: "Admin personal mining",
    description: "Manage owner devices and payout evidence.",
    href: "/crypto-mining-admin",
    action: "Open admin mining",
    icon: Wallet,
  },
] as const;

export const Route = createFileRoute("/unified-mining-center")({
  head: () =>
    pageHead(
      "Unified Mining Center",
      "Mining rentals, memberships, free opportunities and admin mining.",
      "/unified-mining-center",
    ),
  component: UnifiedMiningCenterPage,
});

// prettier-ignore
function UnifiedMiningCenterPage() {
  const [viaBtcUserId, setViaBtcUserId] = useState("");
  const [viaBtcWorkerId, setViaBtcWorkerId] = useState("worker01");
  const [copiedPoolField, setCopiedPoolField] = useState<string | null>(null);
  const workerName = viaBtcUserId.trim() && /^[a-z0-9]{1,64}$/.test(viaBtcWorkerId)
    ? `${viaBtcUserId.trim()}.${viaBtcWorkerId}`
    : "";
  const copyPoolValue = async (field: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedPoolField(field);
      window.setTimeout(() => setCopiedPoolField(null), 1800);
    } catch {
      setCopiedPoolField(null);
    }
  };
  return (
    <>
      <PageHeader
        title="Unified Mining Center"
        subtitle="Mining tools for members and admins."
      />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
        <section className="rounded-2xl border p-5">
          <h2 className="font-semibold">Verified activity, separate balances</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Estimates and pending claims are not income. Only provider-confirmed
            payouts with evidence can become settled funds. Membership and
            contract principal are not mining profit. Returns are not guaranteed.
          </p>
        </section>

        <section className="space-y-4" aria-labelledby="mining-start-heading">
          <div>
            <h2 id="mining-start-heading" className="text-xl font-bold">
              Choose the easiest way to get started
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage these options from your phone or computer. No path
              guarantees income.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <article className="flex flex-col rounded-2xl border bg-card p-5">
              <Gift className="size-6 text-primary" aria-hidden="true" />
              <h3 className="mt-3 font-semibold">
                1. Start free — no miner needed
              </h3>
              <p className="mt-2 flex-1 text-sm text-muted-foreground">
                Learn, complete eligible testnet tasks and try official faucets.
                Testnet tokens and points are not cash and cannot be treated as
                withdrawable mining income.
              </p>
              <Link
                to="/crypto-harvest-hub"
                className="mt-4 inline-flex items-center gap-2 font-semibold text-primary"
              >
                Explore free opportunities <ArrowRight className="size-4" />
              </Link>
            </article>

            <article className="flex flex-col rounded-2xl border bg-card p-5">
              <Pickaxe className="size-6 text-primary" aria-hidden="true" />
              <h3 className="mt-3 font-semibold">2. Use your own ASIC miner</h3>
              <p className="mt-2 flex-1 text-sm text-muted-foreground">
                A compatible SHA-256 Antminer does the mining; your phone
                monitors it. Verify pool access, electricity cost, worker shares
                and payout thresholds before relying on rewards.
              </p>
              <Link
                to="/crypto"
                className="mt-4 inline-flex items-center gap-2 font-semibold text-primary"
              >
                Open member mining account <ArrowRight className="size-4" />
              </Link>
            </article>

            <article className="flex flex-col rounded-2xl border bg-card p-5">
              <ShieldCheck className="size-6 text-primary" aria-hidden="true" />
              <h3 className="mt-3 font-semibold">3. Consider a verified rental</h3>
              <p className="mt-2 flex-1 text-sm text-muted-foreground">
                Independently verify the provider, hardware, hashrate, contract,
                fees, payout rules and Rwanda eligibility before paying.
              </p>
              <Link
                to="/crypto-contracts"
                className="mt-4 inline-flex items-center gap-2 font-semibold text-primary"
              >
                Review contract checks <ArrowRight className="size-4" />
              </Link>
            </article>
          </div>
          <p className="rounded-xl border p-4 text-sm text-muted-foreground">
            Current status: four verified free resources are testnet or faucet
            opportunities, not cash-paying mining jobs. F2Pool Rwanda eligibility
            is pending. ViaBTC and AntPool are not verified live integrations.
            Production has no recorded member mining settlements or payouts yet.
          </p>
          <div className="space-y-3 rounded-xl border p-4">
            <div>
              <h3 className="font-semibold">Hosted mining providers to compare</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                These are public provider candidates, not approved offers. Rwanda account eligibility,
                live capacity, final price, contract terms and a successful test payout must be checked
                before any member is asked to pay. No earnings are guaranteed.
              </p>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <article className="rounded-lg bg-muted/40 p-3">
                <h4 className="font-semibold">BitFuFu — cloud hashrate / miner hosting</h4>
                <p className="mt-1 text-sm text-muted-foreground">
                  Publishes cloud-mining plans and miner-with-hosting listings. Its published S21XP
                  listing shows 270 TH/s and a hosting fee of $0.068/kWh; that is a listing snapshot,
                  not a profit estimate or confirmation of Rwanda availability.
                </p>
                <a href="https://www.bitfufu.com/" target="_blank" rel="noreferrer" className="mt-2 inline-flex text-sm font-semibold text-primary underline underline-offset-4">Official BitFuFu site</a>
                <span className="mt-2 block text-xs text-muted-foreground">Status: candidate. Rwanda is not named in BitFuFu's published cloud-hashrate restricted-country list, but that does not guarantee account/KYC approval. Verify before payment.</span>
                <a href="https://www.bitfufu.com/" target="_blank" rel="noreferrer" className="mt-2 inline-flex rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground">Open provider to register / check access</a>
              </article>
              <article className="rounded-lg bg-muted/40 p-3">
                <h4 className="font-semibold">Bitdeer — cloud hashrate plans</h4>
                <p className="mt-1 text-sm text-muted-foreground">
                  Publishes BTC hashrate plans with separate hashrate and electricity/operations fees.
                  Some plans are limited or sold out; confirm a currently purchasable plan and all
                  recurring fees before comparing returns.
                </p>
                <a href="https://www.bitdeer.com/cloud-mining" target="_blank" rel="noreferrer" className="mt-2 inline-flex text-sm font-semibold text-primary underline underline-offset-4">Official Bitdeer cloud mining</a>
                <span className="mt-2 block text-xs text-muted-foreground">Status: candidate. Bitdeer's product restrictions are not exhaustive; confirm Rwanda cloud-mining access with support/KYC before payment.</span>
                <a href="https://www.bitdeer.com/cloud-mining" target="_blank" rel="noreferrer" className="mt-2 inline-flex rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground">Open cloud plans / check access</a>
              </article>
              <article className="rounded-lg bg-muted/40 p-3">
                <h4 className="font-semibold">NiceHash — hashrate marketplace</h4>
                <p className="mt-1 text-sm text-muted-foreground">
                  Marketplace for buying/selling hashrate, not a fixed hosted-mining contract. Requires
                  pool configuration and careful price/fee/profitability checks; intended for experienced
                  users, not a guaranteed-earnings offer.
                </p>
                <a href="https://www.nicehash.com/" target="_blank" rel="noreferrer" className="mt-2 inline-flex text-sm font-semibold text-primary underline underline-offset-4">Official NiceHash site</a>
                <span className="mt-2 block text-xs text-muted-foreground">Status: advanced candidate. Full KYC is required; country and product eligibility must be confirmed.</span>
                <a href="https://www.nicehash.com/my/register" target="_blank" rel="noreferrer" className="mt-2 inline-flex rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground">Open NiceHash registration</a>
              </article>
            </div>
            <p className="text-xs text-muted-foreground">
              Members can open the official provider pages above now to create or check their own accounts.
              This is an external provider hand-off, not an in-app purchase or connected API. Do not send
              money until the provider confirms Rwanda eligibility, exact order terms and total cost.
              The agency does not collect provider passwords or member deposits through these links.
            </p>
            <p className="text-xs text-muted-foreground">
              A provider is promoted to Verified only after legal identity, Rwanda eligibility, live
              hashrate delivery, complete fees, payout threshold/schedule, withdrawal test and refund
              terms are independently evidenced. A pool such as F2Pool, ViaBTC or AntPool is not itself
              a hosted-hashrate contract.
            </p>
          </div>
        </section>

        <section
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          aria-label="Mining destinations"
        >
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.href}
                className="flex flex-col rounded-2xl border bg-card p-5"
              >
                <Icon className="size-6 text-primary" />
                <h2 className="mt-3 font-semibold">{item.title}</h2>
                <p className="mt-2 flex-1 text-sm text-muted-foreground">
                  {item.description}
                </p>
                <Link
                  to={item.href}
                  className="mt-4 inline-flex items-center gap-2 font-semibold text-primary"
                >
                  {item.action}
                  <ArrowRight className="size-4" />
                </Link>
              </article>
            );
          })}
        </section>

        <section className="space-y-4 rounded-2xl border p-5" aria-labelledby="viabtc-setup-heading">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 id="viabtc-setup-heading" className="text-xl font-bold">ViaBTC Bitcoin pool setup</h2><p className="mt-1 text-sm text-muted-foreground">Member-owned ViaBTC account and worker settings.</p></div><span className="rounded-full border px-3 py-1 text-xs font-medium">BTC · SHA-256</span></div>
          <p className="text-sm text-muted-foreground">Use these settings only with a compatible SHA-256 ASIC miner or authorized mining host. A phone can monitor a miner but cannot produce profitable Bitcoin hashrate by itself.</p>
          <div className="grid gap-3 sm:grid-cols-2"><div className="space-y-1"><label htmlFor="viabtc-user-id" className="text-sm font-medium">Your ViaBTC User ID</label><input id="viabtc-user-id" value={viaBtcUserId} onChange={(event) => setViaBtcUserId(event.target.value)} autoComplete="off" className="w-full rounded-lg border bg-background px-3 py-2 text-sm" placeholder="Enter your ViaBTC account ID" /></div><div className="space-y-1"><label htmlFor="viabtc-worker-id" className="text-sm font-medium">Worker ID</label><input id="viabtc-worker-id" value={viaBtcWorkerId} onChange={(event) => setViaBtcWorkerId(event.target.value.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 64))} autoComplete="off" className="w-full rounded-lg border bg-background px-3 py-2 text-sm" placeholder="worker01" /><p className="text-xs text-muted-foreground">Lowercase letters and numbers only, up to 64 characters.</p></div></div>
          <div className="grid gap-3 sm:grid-cols-2"><div className="rounded-xl bg-muted/50 p-3"><p className="text-xs font-medium text-muted-foreground">Pool 1 · Primary</p><code className="mt-2 block break-all text-sm">stratum+tcp://btc.viabtc.io:3333</code><button type="button" onClick={() => void copyPoolValue("primary", "stratum+tcp://btc.viabtc.io:3333")} className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-primary">{copiedPoolField === "primary" ? <Check className="size-4" /> : <Copy className="size-4" />}{copiedPoolField === "primary" ? "Copied" : "Copy server"}</button></div><div className="rounded-xl bg-muted/50 p-3"><p className="text-xs font-medium text-muted-foreground">Pool 2 · Backup</p><code className="mt-2 block break-all text-sm">stratum+tcp://btc.viabtc.io:443</code><button type="button" onClick={() => void copyPoolValue("backup", "stratum+tcp://btc.viabtc.io:443")} className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-primary">{copiedPoolField === "backup" ? <Check className="size-4" /> : <Copy className="size-4" />}{copiedPoolField === "backup" ? "Copied" : "Copy backup"}</button></div></div>
          <div className="rounded-xl border p-3"><p className="text-xs font-medium text-muted-foreground">Worker name</p><div className="mt-1 flex flex-wrap items-center justify-between gap-2"><code className="break-all text-sm">{workerName || "YourViaBTCUserID.worker01"}</code><button type="button" disabled={!workerName} onClick={() => void copyPoolValue("worker", workerName)} className="inline-flex items-center gap-2 text-sm font-semibold text-primary disabled:cursor-not-allowed disabled:opacity-50">{copiedPoolField === "worker" ? <Check className="size-4" /> : <Copy className="size-4" />}{copiedPoolField === "worker" ? "Copied" : "Copy worker"}</button></div></div>
          <p className="text-xs text-muted-foreground">Pool password is optional; if your miner requires a value, ViaBTC says a simple placeholder such as x may be used. Never enter your ViaBTC login password here. These values are copied in your browser and are not saved by this page.</p>
          <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground"><li>Sign in to your own ViaBTC account and use your User ID above.</li><li>Open your miner's Pool or Miner Configuration page and enter Pool 1, worker name and optional pool password.</li><li>Add Pool 2 as failover, save the miner settings, then check Workers in ViaBTC after the miner stabilizes.</li></ol>
          <a href="https://support.viabtc.com/hc/en-us/articles/7207401012879-BTC-Mining" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-semibold text-primary underline underline-offset-4">Open ViaBTC's official BTC setup guide <ArrowRight className="size-4" /></a>
        </section>

        <section className="rounded-2xl border p-5">
          <h2 className="font-semibold">Pool and free opportunity checks</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            F2Pool, ViaBTC and AntPool are connection targets, not proof of
            active mining or rental availability. Verify provider identity,
            contract, eligibility, fees and payout evidence before payment.
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            The free-source monitor checks website reachability only. It does
            not claim rewards, convert testnet tokens or transfer money.
          </p>
        </section>
      </main>
    </>
  );
}
