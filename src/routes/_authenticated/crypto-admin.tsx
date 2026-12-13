import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { pageHead } from "@/lib/seo";
import {
  createVerifiedReferralCommission,
  listCryptoAdminData,
  reviewCryptoRewardClaim,
  saveCryptoOpportunity,
  triggerCryptoAiScan,
  updateCryptoWithdrawal,
  updateReferralCommission,
} from "@/lib/crypto-admin.functions";

export const Route = createFileRoute("/_authenticated/crypto-admin")({
  head: () =>
    pageHead(
      "Crypto Hub administration",
      "Private administrator tools for crypto opportunities and withdrawal records.",
      { noindex: true },
    ),
  component: CryptoAdminPage,
});

type AdminData = Awaited<ReturnType<typeof listCryptoAdminData>>;
const inputClass = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm";

function CryptoAdminPage() {
  const queryClient = useQueryClient();
  const fetchData = useServerFn(listCryptoAdminData);
  const saveOpportunity = useServerFn(saveCryptoOpportunity);
  const saveWithdrawal = useServerFn(updateCryptoWithdrawal);
  const createCommission = useServerFn(createVerifiedReferralCommission);
  const saveCommissionStatus = useServerFn(updateReferralCommission);
  const saveRewardClaimReview = useServerFn(reviewCryptoRewardClaim);
  const runAiScan = useServerFn(triggerCryptoAiScan);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState("");
  const [message, setMessage] = useState("");
  const [tab, setTab] = useState<
    | "opportunities"
    | "withdrawals"
    | "wallets"
    | "commissions"
    | "referrals"
    | "audit"
    | "claims"
    | "ai"
  >("referrals");
  const dataQuery = useQuery<AdminData>({
    queryKey: ["crypto-admin-data"],
    queryFn: () => fetchData(),
    retry: false,
  });
  const data = dataQuery.data;

  const refresh = async () => queryClient.invalidateQueries({ queryKey: ["crypto-admin-data"] });
  const onRunAiScan = async () => {
    setSaving(true);
    try {
      const result = await runAiScan();
      if (result.skipped) toast.info("Uyu munsi AI scan yamaze kurangira; nta scan isubiwemo.");
      else if (result.status === "partial")
        toast.warning(
          `Market assets: ${result.assets_synced ?? 0}; AI summaries: ${result.summaries_generated ?? 0}. ${result.ai_note ?? "Hari igice kitagenze neza."}`,
        );
      else
        toast.success(
          `AI scan yarangiye. Assets: ${result.assets_synced ?? 0}; AI summaries: ${result.summaries_generated ?? 0}.`,
        );
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "AI scan ntiyashoboye gutangira.");
    } finally {
      setSaving(false);
    }
  };
  const onOpportunitySubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const fd = new FormData(form);
    setSaving(true);
    try {
      const deadlineText = String(fd.get("deadline") ?? "");
      await saveOpportunity({
        data: {
          ...(editingId ? { id: editingId } : {}),
          title: String(fd.get("title")),
          category: String(fd.get("category")) as
            | "pow_mining"
            | "cloud_mining"
            | "staking"
            | "node"
            | "airdrop"
            | "testnet"
            | "faucet"
            | "learn_earn"
            | "prelaunch"
            | "other",
          network: String(fd.get("network") ?? ""),
          asset_kind: String(fd.get("asset_kind")) as
            "native_coin" | "token" | "points" | "prelaunch_unknown" | "unknown",
          asset_symbol: String(fd.get("asset_symbol") ?? ""),
          asset_network: String(fd.get("asset_network") ?? ""),
          asset_contract_address: String(fd.get("asset_contract_address") ?? ""),
          asset_explorer_url: String(fd.get("asset_explorer_url") ?? ""),
          asset_official_reference_url: String(fd.get("asset_official_reference_url") ?? ""),
          market_listing_url: String(fd.get("market_listing_url") ?? ""),
          asset_identity_status: String(fd.get("asset_identity_status")) as
            "unverified" | "verified" | "prelaunch" | "not_applicable",
          reward_asset: String(fd.get("reward_asset") ?? ""),
          reward_details: String(fd.get("reward_details") ?? ""),
          supported_devices: String(fd.get("supported_devices") ?? ""),
          access_model: String(fd.get("access_model")) as "free" | "paid" | "hardware" | "varies",
          official_url: String(fd.get("official_url")),
          eligibility: String(fd.get("eligibility") ?? ""),
          geography: String(fd.get("geography") ?? ""),
          deadline: deadlineText ? new Date(deadlineText).toISOString() : null,
          fees_note: String(fd.get("fees_note") ?? ""),
          payout_conditions: String(fd.get("payout_conditions") ?? ""),
          risk_level: String(fd.get("risk_level")) as "low" | "medium" | "high" | "unverified",
          verification_status: String(fd.get("verification_status")) as
            "pending" | "verified" | "rejected",
        },
      });
      form.reset();
      setEditingId("");
      toast.success("Opportunity saved.");
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save opportunity.");
    } finally {
      setSaving(false);
    }
  };

  const editOpportunity = (item: AdminData["opportunities"][number]) => {
    setEditingId(item.id);
    const form = document.getElementById("crypto-opportunity-form") as HTMLFormElement | null;
    if (!form) return;
    form.reset();
    for (const [key, value] of Object.entries(item)) {
      const field = form.elements.namedItem(key) as
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null;
      if (field && typeof value === "string")
        field.value = key === "deadline" ? value.slice(0, 16) : value;
    }
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const onCommissionSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const fd = new FormData(form);
    setSaving(true);
    try {
      await createCommission({
        data: {
          referred_user_id: String(fd.get("referred_user_id")),
          source_provider: String(fd.get("source_provider")),
          provider_event_id: String(fd.get("provider_event_id")),
          gross_verified_amount: Number(fd.get("gross_verified_amount")),
          commission_rate: Number(fd.get("commission_rate")),
          asset: String(fd.get("asset")),
          evidence_url: String(fd.get("evidence_url")),
        },
      });
      form.reset();
      toast.success(
        "Verified settlement recorded. Commission is pending review; no payout was sent.",
      );
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not record commission.");
    } finally {
      setSaving(false);
    }
  };

  const updateCommissionStatus = async (
    id: string,
    status: "approved" | "reversed" | "paid",
    payoutReference: string,
  ) => {
    if (status === "paid" && payoutReference.trim().length < 4) {
      toast.error("Enter the real payment reference first.");
      return;
    }
    setSaving(true);
    try {
      await saveCommissionStatus({
        data: { id, status, payout_reference: payoutReference.trim() },
      });
      toast.success("Commission status updated. No funds were transferred by this action.");
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Commission update failed.");
    } finally {
      setSaving(false);
    }
  };

  const reviewRewardClaim = async (id: string, status: "reviewing" | "confirmed" | "rejected") => {
    const amount = Number(
      (document.getElementById("claim-amount-" + id) as HTMLInputElement)?.value ?? "",
    );
    const asset = (document.getElementById("claim-asset-" + id) as HTMLInputElement)?.value ?? "";
    const note = (document.getElementById("claim-note-" + id) as HTMLInputElement)?.value ?? "";
    const transactionHash =
      (document.getElementById("claim-tx-" + id) as HTMLInputElement)?.value.trim() ?? "";
    const usdPriceRaw =
      (document.getElementById("claim-usd-price-" + id) as HTMLInputElement)?.value ?? "";
    const priceSourceUrl =
      (document.getElementById("claim-price-source-" + id) as HTMLInputElement)?.value.trim() ?? "";
    const priceObservedRaw =
      (document.getElementById("claim-price-time-" + id) as HTMLInputElement)?.value ?? "";
    const usdPrice = usdPriceRaw ? Number(usdPriceRaw) : undefined;
    const priceObservedAt = priceObservedRaw ? new Date(priceObservedRaw).toISOString() : undefined;
    const hasAnyPriceField = Boolean(usdPriceRaw || priceSourceUrl || priceObservedRaw);
    if (status === "confirmed" && (!(amount > 0) || !asset.trim())) {
      toast.error("Enter the verified reward amount and asset.");
      return;
    }
    if (
      hasAnyPriceField &&
      (status !== "confirmed" ||
        !transactionHash ||
        !(usdPrice && usdPrice > 0) ||
        !priceSourceUrl.startsWith("https://") ||
        !priceObservedAt)
    ) {
      toast.error(
        "USD value needs a transaction hash, positive token price, HTTPS price source and observation time.",
      );
      return;
    }
    setSaving(true);
    try {
      await saveRewardClaimReview({
        data: {
          id,
          status,
          verified_amount: status === "confirmed" ? amount : undefined,
          verified_asset_symbol: status === "confirmed" ? asset.trim().toUpperCase() : undefined,
          admin_note: note,
          transaction_hash: transactionHash || undefined,
          usd_price: hasAnyPriceField ? usdPrice : undefined,
          price_source_url: hasAnyPriceField ? priceSourceUrl : undefined,
          price_observed_at: hasAnyPriceField ? priceObservedAt : undefined,
        },
      });
      toast.success(
        status === "confirmed"
          ? "Reward claim confirmed after review. No funds were transferred."
          : "Reward claim review updated.",
      );
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Claim review failed.");
    } finally {
      setSaving(false);
    }
  };

  const updateWithdrawal = async (
    id: string,
    status: "reviewing" | "rejected" | "paid",
    txHash: string,
    providerReference: string,
  ) => {
    if (status === "paid" && !txHash.trim()) {
      toast.error("Enter and verify the real transaction hash first.");
      return;
    }
    setSaving(true);
    try {
      await saveWithdrawal({
        data: { id, status, tx_hash: txHash.trim(), provider_reference: providerReference.trim() },
      });
      toast.success("Withdrawal record updated.");
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Update failed.");
    } finally {
      setSaving(false);
    }
  };

  if (dataQuery.isPending)
    return (
      <main className="mx-auto max-w-5xl px-4 py-16">Checking administrator permissions…</main>
    );
  if (dataQuery.isError)
    return (
      <main className="mx-auto max-w-xl px-4 py-16">
        <h1 className="text-2xl font-bold">Crypto Hub admin access required</h1>
        <p className="mt-2 text-muted-foreground">
          Access was denied or secure data could not be loaded. Sign in with the account assigned
          the admin role.
        </p>
      </main>
    );

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Crypto Harvest Hub — Owner Admin</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Manage listings, review withdrawal records and inspect public wallet addresses. Every
            action is checked again on the server.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link to="/crypto-mining-admin">Mining Contracts Admin</Link>
        </Button>
      </header>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {(
          [
            ["Opportunities", data.opportunities.length],
            ["Withdrawal records", data.withdrawals.length],
            ["Wallet addresses", data.wallets.length],
            ["Commissions", data.commissions.length],
            ["Referral signups", data.referralAttributions.length],
          ] as const
        ).map(([label, count]) => (
          <div key={label} className="rounded-xl border bg-card p-4">
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="text-2xl font-bold">{count}</p>
          </div>
        ))}
      </div>
      <nav className="flex flex-wrap gap-2" aria-label="Crypto admin sections">
        {(
          [
            "referrals",
            "opportunities",
            "claims",
            "ai",
            "withdrawals",
            "wallets",
            "commissions",
            "audit",
          ] as const
        ).map((value) => (
          <Button
            key={value}
            size="sm"
            variant={tab === value ? "default" : "outline"}
            onClick={() => setTab(value)}
          >
            {value[0].toUpperCase() + value.slice(1)}
          </Button>
        ))}
      </nav>
      {tab === "referrals" && (
        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold">Referral tracking</h2>
            <p className="text-sm text-muted-foreground">
              View referral codes and signups. This is attribution reporting only; it does not
              create commissions or promise rewards.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border bg-card p-4">
              <p className="text-sm text-muted-foreground">Referral codes issued</p>
              <p className="text-2xl font-bold">{data.referralCodes.length}</p>
            </div>
            <div className="rounded-xl border bg-card p-4">
              <p className="text-sm text-muted-foreground">Attributed signups</p>
              <p className="text-2xl font-bold">{data.referralAttributions.length}</p>
            </div>
          </div>
          <div className="space-y-2">
            <h3 className="font-semibold">Referral codes</h3>
            {data.referralCodes.map((item) => (
              <article
                key={item.user_id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card p-4"
              >
                <div>
                  <p className="font-mono font-semibold">{item.referral_code}</p>
                  <p className="break-all text-xs text-muted-foreground">Owner: {item.user_id}</p>
                </div>
                <p className="text-xs text-muted-foreground">
                  Created: {new Date(item.created_at).toLocaleString()}
                </p>
              </article>
            ))}
            {!data.referralCodes.length && (
              <p className="rounded-xl border p-5 text-sm text-muted-foreground">
                No referral codes found.
              </p>
            )}
          </div>
          <div className="space-y-2">
            <h3 className="font-semibold">Attributed signups</h3>
            {data.referralAttributions.map((item) => (
              <article
                key={item.referred_user_id}
                className="space-y-1 rounded-xl border bg-card p-4"
              >
                <p className="font-semibold">
                  Code: <span className="font-mono">{item.referral_code}</span>
                </p>
                <p className="break-all text-xs text-muted-foreground">
                  Referrer: {item.referrer_user_id}
                </p>
                <p className="break-all text-xs text-muted-foreground">
                  New member: {item.referred_user_id}
                </p>
                <p className="text-xs text-muted-foreground">
                  Registered: {new Date(item.created_at).toLocaleString()}
                </p>
              </article>
            ))}
            {!data.referralAttributions.length && (
              <p className="rounded-xl border p-5 text-sm text-muted-foreground">
                No referred signups yet.
              </p>
            )}
          </div>
        </section>
      )}
      {tab === "opportunities" && (
        <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <form
            id="crypto-opportunity-form"
            onSubmit={onOpportunitySubmit}
            className="space-y-3 rounded-2xl border bg-card p-5"
          >
            <h2 className="text-xl font-semibold">
              {editingId ? "Edit opportunity" : "Add opportunity"}
            </h2>
            <p className="text-sm text-muted-foreground">
              Only publish after checking the provider's official website, terms, supported
              countries, fees and payout conditions.
            </p>
            <div>
              <Label>Title</Label>
              <Input name="title" required minLength={3} maxLength={140} />
            </div>
            <div>
              <Label>Category</Label>
              <select name="category" className={inputClass}>
                <option value="pow_mining">Proof-of-work mining</option>
                <option value="cloud_mining">Cloud mining</option>
                <option value="staking">Staking</option>
                <option value="node">Nodes and validators</option>
                <option value="airdrop">Airdrop</option>
                <option value="testnet">Testnet</option>
                <option value="faucet">Faucet</option>
                <option value="learn_earn">Learn and earn</option>
                <option value="prelaunch">Upcoming / pre-launch</option>
                <option value="other">Other rewards</option>
              </select>
            </div>
            <div>
              <Label>Access model</Label>
              <select name="access_model" className={inputClass}>
                <option value="free">Free</option>
                <option value="paid">Paid / capital required</option>
                <option value="hardware">Hardware required</option>
                <option value="varies">Varies by provider</option>
              </select>
            </div>
            <div>
              <Label>Reward asset / token (display name)</Label>
              <Input name="reward_asset" maxLength={40} placeholder="Bitcoin, Ether, USDT…" />
            </div>
            <div>
              <Label>Asset type</Label>
              <select name="asset_kind" className={inputClass}>
                <option value="unknown">Unknown / not confirmed</option>
                <option value="native_coin">Native blockchain coin</option>
                <option value="token">Issued token</option>
                <option value="points">Reward points (not crypto)</option>
                <option value="prelaunch_unknown">Token not issued yet</option>
              </select>
            </div>
            <div>
              <Label>Exact asset symbol</Label>
              <Input name="asset_symbol" maxLength={20} placeholder="BTC, ETH, USDT…" />
            </div>
            <div>
              <Label>Asset network / chain</Label>
              <Input
                name="asset_network"
                maxLength={60}
                placeholder="Bitcoin, Ethereum, TRON, Solana…"
              />
            </div>
            <div>
              <Label>Token contract / mint address (tokens only)</Label>
              <Input
                name="asset_contract_address"
                maxLength={160}
                placeholder="Exact contract or mint address from official source"
              />
            </div>
            <div>
              <Label>Official coin/token source HTTPS URL</Label>
              <Input
                name="asset_official_reference_url"
                type="url"
                placeholder="Official project documentation showing this exact asset address"
              />
            </div>
            <div>
              <Label>Blockchain explorer HTTPS URL</Label>
              <Input
                name="asset_explorer_url"
                type="url"
                placeholder="https://etherscan.io/token/…"
              />
            </div>
            <div>
              <Label>Market listing HTTPS URL (optional)</Label>
              <Input
                name="market_listing_url"
                type="url"
                placeholder="https://www.coingecko.com/en/coins/…"
              />
            </div>
            <div>
              <Label>Asset identity status</Label>
              <select name="asset_identity_status" className={inputClass}>
                <option value="unverified">Unverified — do not publish as genuine</option>
                <option value="verified">Verified against official source + explorer</option>
                <option value="prelaunch">Pre-launch — token not issued yet</option>
                <option value="not_applicable">Not applicable (points only)</option>
              </select>
            </div>
            <div>
              <Label>Reward details / earning mechanism</Label>
              <Textarea
                name="reward_details"
                maxLength={2000}
                placeholder="Explain how the reward is earned and when it becomes claimable."
              />
            </div>
            <div>
              <Label>Supported devices / requirements</Label>
              <Input
                name="supported_devices"
                maxLength={300}
                placeholder="Android, browser, GPU, ASIC, validator server…"
              />
            </div>
            <div>
              <Label>Network</Label>
              <Input name="network" maxLength={60} placeholder="TRON, Ethereum, Bitcoin…" />
            </div>
            <div>
              <Label>Official HTTPS URL</Label>
              <Input name="official_url" type="url" required placeholder="https://…" />
            </div>
            <div>
              <Label>Eligibility</Label>
              <Textarea name="eligibility" maxLength={2000} />
            </div>
            <div>
              <Label>Geography / supported countries</Label>
              <Input
                name="geography"
                maxLength={200}
                placeholder="Worldwide; Rwanda excluded; etc."
              />
            </div>
            <div>
              <Label>Deadline (optional)</Label>
              <Input name="deadline" type="datetime-local" />
            </div>
            <div>
              <Label>Fees / costs</Label>
              <Textarea name="fees_note" maxLength={1000} />
            </div>
            <div>
              <Label>Payout conditions</Label>
              <Textarea name="payout_conditions" maxLength={2000} />
            </div>
            <div>
              <Label>Risk level</Label>
              <select name="risk_level" className={inputClass}>
                <option value="unverified">Unverified</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
            <div>
              <Label>Publication status</Label>
              <select name="verification_status" className={inputClass}>
                <option value="pending">Pending review</option>
                <option value="verified">Verified and publish</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={saving}>
                {saving ? "Saving…" : "Save opportunity"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  (document.getElementById("crypto-opportunity-form") as HTMLFormElement)?.reset();
                  setEditingId("");
                }}
              >
                Clear
              </Button>
            </div>
          </form>
          <div className="space-y-3">
            <h2 className="text-xl font-semibold">All opportunities</h2>
            {data.opportunities.map((item) => (
              <article key={item.id} className="space-y-2 rounded-xl border bg-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold">{item.title}</h3>
                    <p className="text-xs text-muted-foreground">
                      {item.category} · {item.network || "Network not specified"} ·{" "}
                      {item.access_model || "varies"}
                      {item.reward_asset ? " · " + item.reward_asset : ""}
                    </p>
                  </div>
                  <Badge
                    variant={item.verification_status === "verified" ? "default" : "secondary"}
                  >
                    {item.verification_status}
                  </Badge>
                </div>
                <a
                  className="break-all text-sm text-primary underline"
                  href={item.official_url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {item.official_url}
                </a>
                <p className="text-sm text-muted-foreground">
                  {item.reward_details || item.eligibility || "No reward or eligibility notes."}
                </p>
                <p className="text-xs text-muted-foreground">
                  Asset: {item.asset_symbol || item.reward_asset || "Not specified"} · Type:{" "}
                  {item.asset_kind || "unknown"} · Identity:{" "}
                  {item.asset_identity_status || "unverified"}
                </p>
                {item.asset_contract_address && (
                  <p className="break-all text-xs text-muted-foreground">
                    Contract / mint: {item.asset_contract_address}
                  </p>
                )}
                {item.asset_official_reference_url && (
                  <a
                    className="break-all text-xs text-primary underline"
                    href={item.asset_official_reference_url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Official asset source
                  </a>
                )}
                {item.asset_explorer_url && (
                  <a
                    className="break-all text-xs text-primary underline"
                    href={item.asset_explorer_url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open blockchain explorer
                  </a>
                )}
                {item.market_listing_url && (
                  <a
                    className="ml-3 break-all text-xs text-primary underline"
                    href={item.market_listing_url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open market listing
                  </a>
                )}
                <p className="text-xs text-muted-foreground">
                  Last verified:{" "}
                  {item.last_verified_at
                    ? new Date(item.last_verified_at).toLocaleString()
                    : "Not verified yet"}{" "}
                  · Devices: {item.supported_devices || "Not specified"}
                </p>
                <Button size="sm" variant="outline" onClick={() => editOpportunity(item)}>
                  Edit
                </Button>
              </article>
            ))}
            {!data.opportunities.length && (
              <p className="rounded-xl border p-6 text-sm text-muted-foreground">
                No opportunities added yet.
              </p>
            )}
          </div>
        </section>
      )}
      {tab === "claims" && (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Daily activity & reward claims</h2>
          <p className="text-sm text-muted-foreground">
            Review member evidence against the provider dashboard and blockchain explorer.
            Confirming a claim records a verified reward; it does not transfer funds or create a
            withdrawal automatically.
          </p>
          {data.rewardClaims.map((item) => (
            <article key={item.id} className="space-y-3 rounded-xl border bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <strong>
                    {item.claimed_amount} {item.asset_symbol}
                  </strong>
                  <p className="text-xs text-muted-foreground">
                    {data.opportunities.find((o) => o.id === item.opportunity_id)?.title ||
                      item.opportunity_id}
                  </p>
                </div>
                <Badge variant={item.status === "confirmed" ? "default" : "secondary"}>
                  {item.status}
                </Badge>
              </div>
              <p className="break-all text-xs text-muted-foreground">
                Member: {item.user_id} · Network: {item.asset_network || "Not provided"}
              </p>
              {item.provider_event_id && (
                <p className="break-all text-xs text-muted-foreground">
                  Provider event: {item.provider_event_id}
                </p>
              )}
              {item.transaction_hash && (
                <p className="break-all text-xs text-muted-foreground">
                  Transaction hash: {item.transaction_hash}
                </p>
              )}
              <a
                className="break-all text-sm text-primary underline"
                href={item.evidence_url}
                target="_blank"
                rel="noreferrer"
              >
                Open submitted evidence
              </a>
              {item.member_note && <p className="text-sm">{item.member_note}</p>}
              {item.status !== "confirmed" && item.status !== "rejected" && (
                <div className="grid gap-2 sm:grid-cols-3">
                  <div>
                    <Label htmlFor={"claim-amount-" + item.id}>Verified amount</Label>
                    <Input
                      id={"claim-amount-" + item.id}
                      type="number"
                      min="0.00000001"
                      step="any"
                      defaultValue={item.claimed_amount}
                    />
                  </div>
                  <div>
                    <Label htmlFor={"claim-asset-" + item.id}>Verified asset symbol</Label>
                    <Input
                      id={"claim-asset-" + item.id}
                      defaultValue={item.asset_symbol}
                      maxLength={20}
                    />
                  </div>
                  <div>
                    <Label htmlFor={"claim-tx-" + item.id}>
                      Verified transaction hash (required for USD valuation)
                    </Label>
                    <Input
                      id={"claim-tx-" + item.id}
                      defaultValue={item.transaction_hash || ""}
                      maxLength={200}
                    />
                  </div>
                  <div>
                    <Label htmlFor={"claim-usd-price-" + item.id}>
                      Token price (USD per token, optional)
                    </Label>
                    <Input
                      id={"claim-usd-price-" + item.id}
                      type="number"
                      min="0.000000000001"
                      step="any"
                      placeholder="Only with reliable market quote"
                    />
                  </div>
                  <div>
                    <Label htmlFor={"claim-price-source-" + item.id}>
                      Price source URL (HTTPS)
                    </Label>
                    <Input
                      id={"claim-price-source-" + item.id}
                      type="url"
                      placeholder="https://…"
                    />
                  </div>
                  <div>
                    <Label htmlFor={"claim-price-time-" + item.id}>Price observed at</Label>
                    <Input id={"claim-price-time-" + item.id} type="datetime-local" />
                  </div>
                  <div>
                    <Label htmlFor={"claim-note-" + item.id}>Admin note</Label>
                    <Input
                      id={"claim-note-" + item.id}
                      defaultValue={item.admin_note || ""}
                      maxLength={1000}
                    />
                  </div>
                  <div className="flex flex-wrap gap-2 sm:col-span-3">
                    <Button
                      size="sm"
                      disabled={saving}
                      onClick={() => reviewRewardClaim(item.id, "reviewing")}
                    >
                      Mark reviewing
                    </Button>
                    <Button
                      size="sm"
                      disabled={saving}
                      onClick={() => reviewRewardClaim(item.id, "confirmed")}
                    >
                      Confirm verified reward
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={saving}
                      onClick={() => reviewRewardClaim(item.id, "rejected")}
                    >
                      Reject
                    </Button>
                  </div>
                </div>
              )}
              {item.status === "confirmed" && (
                <p className="text-sm text-muted-foreground">
                  Confirmed: {item.verified_amount} {item.verified_asset_symbol} ·{" "}
                  {item.reviewed_at ? new Date(item.reviewed_at).toLocaleString() : ""}
                  {item.value_verified && item.usd_value != null ? (
                    <span className="ml-2 font-semibold">
                      Verified market value: ${Number(item.usd_value).toFixed(2)} USD
                    </span>
                  ) : (
                    <span className="ml-2">USD value not verified</span>
                  )}
                </p>
              )}
              {item.admin_note && (
                <p className="text-xs text-muted-foreground">Admin note: {item.admin_note}</p>
              )}
            </article>
          ))}
          {!data.rewardClaims.length && (
            <p className="rounded-xl border p-6 text-sm text-muted-foreground">
              No member reward claims yet.
            </p>
          )}
        </section>
      )}
      {tab === "ai" && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">AI automation monitor</h2>
              <p className="text-sm text-muted-foreground">
                Daily market sync runs automatically through the protected Vercel Cron endpoint. AI
                writes short educational profiles from market metadata only; it does not invent
                mining or reward programmes.
              </p>
              <a href="/crypto-market" className="text-sm text-primary underline">
                Open public Crypto AI Market
              </a>
            </div>
            <Button
              onClick={onRunAiScan}
              disabled={
                saving ||
                !data.aiConfiguration.gatewayConfigured ||
                !data.aiConfiguration.coinGeckoConfigured ||
                !data.aiConfiguration.cronSecretConfigured
              }
            >
              {saving ? "Running AI scan…" : "Run AI scan now"}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Manual scans use the same daily idempotency lock as the scheduled job. A completed daily
            run cannot be duplicated.
          </p>
          <div className="grid gap-2 sm:grid-cols-3">
            <div className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">CoinGecko API</p>
              <Badge variant={data.aiConfiguration.coinGeckoConfigured ? "default" : "destructive"}>
                {data.aiConfiguration.coinGeckoConfigured ? "Configured" : "Missing production key"}
              </Badge>
            </div>
            <div className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">AI Gateway</p>
              <Badge variant={data.aiConfiguration.gatewayConfigured ? "default" : "destructive"}>
                {data.aiConfiguration.gatewayConfigured ? "Configured" : "Missing key"}
              </Badge>
            </div>
            <div className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">Cron protection</p>
              <Badge
                variant={data.aiConfiguration.cronSecretConfigured ? "default" : "destructive"}
              >
                {data.aiConfiguration.cronSecretConfigured ? "Configured" : "Missing secret"}
              </Badge>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border bg-card p-4">
              <p className="text-xs text-muted-foreground">Automation runs</p>
              <p className="text-2xl font-bold">{data.aiRuns.length}</p>
            </div>
            <div className="rounded-xl border bg-card p-4">
              <p className="text-xs text-muted-foreground">Market opportunities</p>
              <p className="text-2xl font-bold">{data.opportunities.length}</p>
            </div>
            <div className="rounded-xl border bg-card p-4">
              <p className="text-xs text-muted-foreground">AI model</p>
              <p className="text-sm font-semibold">zai/glm-5.3-flash</p>
            </div>
          </div>
          {data.aiRuns.map((run) => (
            <article key={run.id} className="space-y-2 rounded-xl border bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong>{run.task_name.replaceAll("_", " ")}</strong>
                <Badge variant={run.status === "completed" ? "default" : "secondary"}>
                  {run.status}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Started: {new Date(run.started_at).toLocaleString()} · Finished:{" "}
                {run.finished_at ? new Date(run.finished_at).toLocaleString() : "Still running"}
              </p>
              <p className="text-sm">
                Assets synced: {run.assets_synced} · AI profiles generated:{" "}
                {run.summaries_generated}
              </p>
              <p className="text-xs text-muted-foreground">Model: {run.model || "Not recorded"}</p>
              {run.error_message && (
                <p className="break-words text-sm text-destructive">Notice: {run.error_message}</p>
              )}
            </article>
          ))}
          {!data.aiRuns.length && (
            <p className="rounded-xl border p-6 text-sm text-muted-foreground">
              No automation run has completed yet. The scheduled job becomes active after the latest
              production deployment.
            </p>
          )}
        </section>
      )}
      {tab === "withdrawals" && (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Member withdrawal records</h2>
          <p className="text-sm text-muted-foreground">
            This dashboard does not send funds. Mark a record paid only after completing the
            transfer externally and independently checking the transaction on the correct network
            explorer.
          </p>
          {data.withdrawals.map((item) => (
            <article key={item.id} className="space-y-3 rounded-xl border bg-card p-4">
              <div className="flex flex-wrap justify-between gap-2">
                <strong>
                  {item.amount} {item.asset} · {item.network}
                </strong>
                <Badge variant="secondary">{item.status}</Badge>
              </div>
              <p className="break-all text-sm">Destination: {item.destination_address}</p>
              <p className="text-xs text-muted-foreground">
                Member ID: {item.user_id} · {new Date(item.created_at).toLocaleString()}
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor={"tx-" + item.id}>Blockchain transaction hash</Label>
                  <Input
                    id={"tx-" + item.id}
                    placeholder="Required before marking paid"
                    defaultValue={item.tx_hash ?? ""}
                  />
                  <Label htmlFor={"provider-ref-" + item.id}>
                    Payment provider reference (optional)
                  </Label>
                  <Input
                    id={"provider-ref-" + item.id}
                    placeholder="MTN MoMo / exchange reference"
                    defaultValue={item.provider_reference ?? ""}
                  />
                </div>
                <div className="flex flex-wrap items-end gap-2">
                  {(["reviewing", "rejected", "paid"] as const).map((status) => (
                    <Button
                      key={status}
                      size="sm"
                      variant={status === "paid" ? "default" : "outline"}
                      disabled={saving}
                      onClick={() =>
                        updateWithdrawal(
                          item.id,
                          status,
                          (document.getElementById("tx-" + item.id) as HTMLInputElement)?.value ??
                            "",
                          (document.getElementById("provider-ref-" + item.id) as HTMLInputElement)
                            ?.value ?? "",
                        )
                      }
                    >
                      {status}
                    </Button>
                  ))}
                </div>
              </div>
            </article>
          ))}
          {!data.withdrawals.length && (
            <p className="rounded-xl border p-6 text-sm text-muted-foreground">
              No withdrawal records yet.
            </p>
          )}
        </section>
      )}
      {tab === "audit" && (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Security audit log</h2>
          <p className="text-sm text-muted-foreground">
            Read-only history of administrator actions. Audit entries cannot be edited from this
            dashboard.
          </p>
          {data.auditEvents.map((event) => (
            <article key={event.id} className="space-y-1 rounded-xl border bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong>{event.action.replaceAll("_", " ")}</strong>
                <Badge variant="secondary">{event.target_type}</Badge>
              </div>
              <p className="break-all text-xs text-muted-foreground">
                Actor: {event.actor_user_id} · Target: {event.target_id}
              </p>
              <p className="text-xs text-muted-foreground">
                {new Date(event.created_at).toLocaleString()}
              </p>
              <pre className="overflow-x-auto rounded-md bg-muted p-3 text-xs">
                {JSON.stringify(event.metadata, null, 2)}
              </pre>
            </article>
          ))}
          {!data.auditEvents.length && (
            <p className="rounded-xl border p-6 text-sm text-muted-foreground">
              No audit events recorded yet.
            </p>
          )}
        </section>
      )}
      {tab === "wallets" && (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Public wallet address book</h2>
          {data.wallets.map((wallet) => (
            <article key={wallet.id} className="rounded-xl border bg-card p-4">
              <p className="font-semibold">
                {wallet.label} · {wallet.asset} ({wallet.network})
              </p>
              <p className="break-all font-mono text-sm">{wallet.public_address}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Member ID: {wallet.user_id} {wallet.is_default ? "· Default" : ""}
              </p>
            </article>
          ))}
          {!data.wallets.length && (
            <p className="rounded-xl border p-6 text-sm text-muted-foreground">
              No wallet addresses.
            </p>
          )}
        </section>
      )}
      {tab === "commissions" && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Referral commissions</h2>
          <form
            onSubmit={onCommissionSubmit}
            className="grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-2"
          >
            <p className="sm:col-span-2 text-sm text-muted-foreground">
              Record a commission only after manually checking the provider's own dashboard or
              settlement report. The system calculates the commission and stores a unique provider
              event reference to prevent duplicate recording. This does not send funds.
            </p>
            <div>
              <Label>Referred member</Label>
              <select name="referred_user_id" required className={inputClass}>
                <option value="">Select attributed signup</option>
                {data.referralAttributions.map((item) => (
                  <option key={item.referred_user_id} value={item.referred_user_id}>
                    {item.referred_user_id} · {item.referral_code}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label>Provider name</Label>
              <Input
                name="source_provider"
                required
                minLength={2}
                maxLength={100}
                placeholder="Provider name"
              />
            </div>
            <div>
              <Label>Unique provider event / settlement ID</Label>
              <Input name="provider_event_id" required minLength={3} maxLength={200} />
            </div>
            <div>
              <Label>Gross amount confirmed</Label>
              <Input
                name="gross_verified_amount"
                type="number"
                min="0.00000001"
                step="any"
                required
              />
            </div>
            <div>
              <Label>Commission rate (%)</Label>
              <Input name="commission_rate" type="number" min="0" max="100" step="0.01" required />
            </div>
            <div>
              <Label>Asset</Label>
              <Input name="asset" required maxLength={20} placeholder="USDT, BTC…" />
            </div>
            <div className="sm:col-span-2">
              <Label>HTTPS evidence URL (provider report / transaction proof)</Label>
              <Input name="evidence_url" type="url" required placeholder="https://…" />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={saving || data.referralAttributions.length === 0}>
                {saving ? "Saving…" : "Record verified settlement"}
              </Button>
            </div>
          </form>
          <p className="text-sm text-muted-foreground">
            New records are created as pending. The provider event ID is unique per provider;
            duplicates are rejected by the database.
          </p>
          {data.commissions.map((item) => (
            <article key={item.id} className="space-y-2 rounded-xl border bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">
                  {item.commission_amount} {item.asset} · {item.status}
                </p>
                <Badge variant={item.status === "paid" ? "default" : "secondary"}>
                  {item.status}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                Provider: {item.source_provider} · Referrer: {item.referrer_user_id} · Referred:{" "}
                {item.referred_user_id}
              </p>
              <p className="text-xs text-muted-foreground">
                Provider event: {item.provider_event_id} · Rate: {item.commission_rate}
              </p>
              {item.evidence_url && (
                <a
                  className="break-all text-sm text-primary underline"
                  href={item.evidence_url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open settlement evidence
                </a>
              )}
              <p className="text-xs text-muted-foreground">
                Verified by: {item.verified_by || "Legacy record"} ·{" "}
                {item.verified_at
                  ? new Date(item.verified_at).toLocaleString()
                  : "No verification timestamp"}
              </p>
              {item.payout_reference && (
                <p className="break-all text-xs text-muted-foreground">
                  Payment reference: {item.payout_reference}
                </p>
              )}
              {item.status === "pending" && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    disabled={saving}
                    onClick={() => updateCommissionStatus(item.id, "approved", "")}
                  >
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={saving}
                    onClick={() => updateCommissionStatus(item.id, "reversed", "")}
                  >
                    Reverse
                  </Button>
                </div>
              )}
              {item.status === "approved" && (
                <div className="flex flex-wrap gap-2">
                  <Input
                    id={"commission-ref-" + item.id}
                    placeholder="Real payment reference"
                    className="max-w-sm"
                  />
                  <Button
                    size="sm"
                    disabled={saving}
                    onClick={() =>
                      updateCommissionStatus(
                        item.id,
                        "paid",
                        (document.getElementById("commission-ref-" + item.id) as HTMLInputElement)
                          ?.value ?? "",
                      )
                    }
                  >
                    Mark paid
                  </Button>
                </div>
              )}
            </article>
          ))}
          {!data.commissions.length && (
            <p className="rounded-xl border p-6 text-sm text-muted-foreground">
              No commission records.
            </p>
          )}
        </section>
      )}
      <aside className="rounded-xl border border-warning/50 bg-warning/10 p-4 text-sm">
        <strong>Security reminder:</strong> Never ask members for seed phrases, private keys, wallet
        passwords or remote access. A transaction hash typed into this form is only a record; verify
        it independently before treating a payout as complete.
      </aside>
    </main>
  );
}
