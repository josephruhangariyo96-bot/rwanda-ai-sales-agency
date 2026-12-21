import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createOwnerMiningDevice,
  listOwnerPersonalMining,
  recordOwnerMiningPayoutEvidence,
  reviewOwnerMiningPayoutEvidence,
} from "@/lib/crypto-mining.functions";

type Provider = "viabtc" | "f2pool" | "antpool" | "other";
type OwnerMiningDevice = {
  id: string;
  device_label: string;
  device_model?: string | null;
  provider: Provider;
  asset: string;
  algorithm: string;
  worker_name?: string | null;
  status: string;
};
type OwnerMiningPayout = {
  id: string;
  amount: number | string;
  asset: string;
  provider: Provider;
  provider_payout_reference: string;
  transaction_hash?: string | null;
  evidence_url?: string | null;
  status: string;
};

const providerLabel: Record<Provider, string> = {
  viabtc: "ViaBTC",
  f2pool: "F2Pool",
  antpool: "AntPool",
  other: "Other provider",
};

export function OwnerPersonalMiningPanel() {
  const queryClient = useQueryClient();
  const load = useServerFn(listOwnerPersonalMining);
  const saveDevice = useServerFn(createOwnerMiningDevice);
  const savePayout = useServerFn(recordOwnerMiningPayoutEvidence);
  const reviewPayout = useServerFn(reviewOwnerMiningPayoutEvidence);
  const [busy, setBusy] = useState(false);
  const query = useQuery({
    queryKey: ["owner-personal-mining"],
    queryFn: () => load(),
    retry: false,
    staleTime: 0,
    refetchInterval: 30 * 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["owner-personal-mining"] });

  const onDevice = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setBusy(true);
    try {
      await saveDevice({
        data: {
          provider: String(values.get("provider")) as Provider,
          device_label: String(values.get("device_label")),
          device_model: String(values.get("device_model") ?? ""),
          worker_name: String(values.get("worker_name") ?? ""),
          pool_endpoint: String(values.get("pool_endpoint") ?? ""),
          hardware_evidence_url: String(values.get("hardware_evidence_url") ?? "") || undefined,
          provider_account_reference: String(values.get("provider_account_reference") ?? ""),
          notes: String(values.get("notes") ?? ""),
        },
      });
      form.reset();
      toast.success("Personal mining device saved. It is not marked online until verified.");
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Device could not be saved.");
    } finally {
      setBusy(false);
    }
  };

  const onReviewPayout = async (id: string, status: "confirmed" | "rejected") => {
    if (
      status === "confirmed" &&
      !window.confirm(
        "Confirm that you independently checked the provider payout and the transaction on the relevant blockchain explorer?",
      )
    )
      return;
    setBusy(true);
    try {
      await reviewPayout({ data: { id, status } });
      toast.success(
        status === "confirmed"
          ? "Personal mining payout evidence confirmed. No funds were transferred."
          : "Personal mining payout evidence rejected.",
      );
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Personal payout review failed.");
    } finally {
      setBusy(false);
    }
  };

  const onPayout = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setBusy(true);
    try {
      await savePayout({
        data: {
          provider: String(values.get("provider")) as Provider,
          device_id: String(values.get("device_id") ?? "") || undefined,
          amount: Number(values.get("amount")),
          asset: String(values.get("asset") || "BTC"),
          provider_payout_reference: String(values.get("provider_payout_reference")),
          transaction_hash: String(values.get("transaction_hash") ?? "") || undefined,
          evidence_url: String(values.get("evidence_url") ?? "") || undefined,
        },
      });
      form.reset();
      toast.success(
        "Payout evidence saved for verification; it has not been counted as confirmed income.",
      );
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Payout evidence could not be saved.");
    } finally {
      setBusy(false);
    }
  };

  if (query.isPending) {
    return (
      <section className="rounded-2xl border p-5">Loading your private mining ledger…</section>
    );
  }

  if (query.isError || !query.data) {
    return (
      <section
        className="space-y-3 rounded-2xl border border-destructive/30 p-5"
        aria-live="polite"
      >
        <h2 className="text-xl font-bold">Admin personal mining</h2>
        <p className="text-sm text-muted-foreground">
          The private mining ledger could not be loaded. This does not affect member accounts or
          platform commissions.
        </p>
        {query.error instanceof Error ? (
          <p role="alert" className="break-words rounded-lg bg-destructive/5 p-3 text-sm">
            {query.error.message}
          </p>
        ) : null}
        <Button
          type="button"
          variant="outline"
          onClick={() => void query.refetch()}
          disabled={query.isFetching}
        >
          {query.isFetching ? "Checking…" : "Retry personal mining ledger"}
        </Button>
      </section>
    );
  }

  const devices = query.data.devices as OwnerMiningDevice[];
  const payouts = query.data.payouts as OwnerMiningPayout[];
  const confirmedByAsset = payouts
    .filter((p: OwnerMiningPayout) => p.status === "confirmed")
    .reduce(
      (totals: Record<string, number>, payout: OwnerMiningPayout) => {
        totals[payout.asset] = (totals[payout.asset] ?? 0) + Number(payout.amount);
        return totals;
      },
      {} as Record<string, number>,
    );
  const confirmedSummary = Object.entries(confirmedByAsset)
    .map(
      ([asset, amount]) =>
        `${amount.toLocaleString(undefined, { maximumFractionDigits: 8 })} ${asset}`,
    )
    .join(" · ");

  return (
    <section className="space-y-5 rounded-2xl border border-primary/30 bg-primary/5 p-5 sm:p-7">
      <div>
        <h2 className="text-2xl font-bold">Admin personal mining — separate account</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {
            "This ledger is separate from member balances and platform commissions. Register rented equipment or contracted mining power here, then add provider payout evidence. A registered rental is not a live miner; submitted payout evidence is not confirmed income."
          }
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">My devices</p>
          <p className="text-2xl font-bold">{devices.length}</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Payout evidence entries</p>
          <p className="text-2xl font-bold">{payouts.length}</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Confirmed payouts</p>
          <p className="text-2xl font-bold">
            {payouts.filter((p: OwnerMiningPayout) => p.status === "confirmed").length}
          </p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Confirmed personal mining income</p>
          <p className="mt-1 break-words text-sm font-bold">
            {confirmedSummary || "No confirmed payouts yet"}
          </p>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        Confirmed totals are grouped by coin and remain separate from member mining allocations
        and Marketplace seller fees. Pending evidence is excluded.
      </p>

      <form
        onSubmit={(event) => void onDevice(event)}
        className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2"
      >
        <h3 className="font-semibold sm:col-span-2">
          Register my rented mining device / mining-power contract
        </h3>
        <div className="space-y-1">
          <Label>Mining provider</Label>
          <select
            name="provider"
            className="h-10 w-full rounded-md border bg-background px-3 text-sm"
          >
            <option value="f2pool">F2Pool</option>
            <option value="viabtc">ViaBTC</option>
            <option value="antpool">AntPool</option>
            <option value="other">Other</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label>Device label</Label>
          <Input
            name="device_label"
            required
            minLength={2}
            maxLength={120}
            placeholder="My rented mining device"
          />
        </div>
        <div className="space-y-1">
          <Label>Model (optional)</Label>
          <Input name="device_model" placeholder="Provider device model" />
        </div>
        <div className="space-y-1">
          <Label>Worker name</Label>
          <Input name="worker_name" placeholder="worker01" />
        </div>
        <div className="space-y-1">
          <Label>Pool endpoint</Label>
          <Input name="pool_endpoint" placeholder="stratum endpoint" />
        </div>
        <div className="space-y-1">
          <Label>Provider account / subaccount</Label>
          <Input name="provider_account_reference" />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label>Hardware evidence URL (optional)</Label>
          <Input name="hardware_evidence_url" type="url" placeholder="https://…" />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label>Notes</Label>
          <Input name="notes" maxLength={1000} />
        </div>
        <Button type="submit" disabled={busy} className="sm:col-span-2">
          {busy ? "Saving…" : "Save my device"}
        </Button>
      </form>

      <div className="space-y-2">
        <h3 className="font-semibold">My personal devices</h3>
        {devices.length ? (
          devices.map((device: OwnerMiningDevice) => (
            <article
              key={device.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-3 text-sm"
            >
              <div>
                <p className="font-medium">
                  {device.device_label} {device.device_model ? "· " + device.device_model : ""}
                </p>
                <p className="text-xs text-muted-foreground">
                  {providerLabel[device.provider as Provider]} · {device.asset} /{device.algorithm}{" "}
                  · Worker: {device.worker_name || "not set"}
                </p>
              </div>
              <Badge variant="outline">{device.status}</Badge>
            </article>
          ))
        ) : (
          <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
            No personal mining devices registered yet.
          </p>
        )}
      </div>

      <form
        onSubmit={(event) => void onPayout(event)}
        className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2"
      >
        <h3 className="font-semibold sm:col-span-2">Record my provider payout evidence</h3>
        <div className="space-y-1">
          <Label>Provider</Label>
          <select
            name="provider"
            className="h-10 w-full rounded-md border bg-background px-3 text-sm"
          >
            <option value="f2pool">F2Pool</option>
            <option value="viabtc">ViaBTC</option>
            <option value="antpool">AntPool</option>
            <option value="other">Other</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label>Device</Label>
          <select
            name="device_id"
            className="h-10 w-full rounded-md border bg-background px-3 text-sm"
          >
            <option value="">Not linked</option>
            {devices.map((device: OwnerMiningDevice) => (
              <option key={device.id} value={device.id}>
                {device.device_label}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <Label>Amount</Label>
          <Input name="amount" type="number" min="0.00000001" step="0.00000001" required />
        </div>
        <div className="space-y-1">
          <Label>Asset</Label>
          <Input name="asset" defaultValue="BTC" maxLength={12} required />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label>Provider payout reference</Label>
          <Input name="provider_payout_reference" minLength={3} maxLength={180} required />
        </div>
        <div className="space-y-1">
          <Label>Transaction hash</Label>
          <Input name="transaction_hash" minLength={12} maxLength={180} required />
        </div>
        <div className="space-y-1">
          <Label>HTTPS provider / explorer evidence URL</Label>
          <Input name="evidence_url" type="url" placeholder="https://…" required />
        </div>
        <Button type="submit" disabled={busy} className="sm:col-span-2">
          {busy ? "Saving…" : "Save payout evidence"}
        </Button>
        <p className="text-xs text-muted-foreground sm:col-span-2">
          Payouts remain pending evidence until the transaction and provider record are
          independently checked. This does not create or credit a wallet balance.
        </p>
      </form>

      <div className="space-y-2">
        <h3 className="font-semibold">My personal payout history</h3>
        {payouts.length ? (
          payouts.map((payout: OwnerMiningPayout) => (
            <article
              key={payout.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-3 text-sm"
            >
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  {payout.amount} {payout.asset}
                </p>
                <p className="text-xs text-muted-foreground">
                  {providerLabel[payout.provider as Provider]} · Ref:{" "}
                  {payout.provider_payout_reference}
                </p>
                {payout.transaction_hash ? (
                  <p className="mt-1 break-all font-mono text-xs text-muted-foreground">
                    Transaction: {payout.transaction_hash}
                  </p>
                ) : null}
                {payout.evidence_url ? (
                  <a
                    className="mt-1 inline-block break-all text-xs text-primary underline"
                    href={payout.evidence_url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open payout evidence
                  </a>
                ) : null}
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={payout.status === "confirmed" ? "default" : "secondary"}>
                  {payout.status.replaceAll("_", " ")}
                </Badge>
                {payout.status === "pending_evidence" ? (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      disabled={busy || !payout.transaction_hash || !payout.evidence_url}
                      onClick={() => void onReviewPayout(payout.id, "confirmed")}
                    >
                      Confirm verified payout
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => void onReviewPayout(payout.id, "rejected")}
                    >
                      Reject
                    </Button>
                  </>
                ) : null}
              </div>
            </article>
          ))
        ) : (
          <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
            No personal payout records yet.
          </p>
        )}
      </div>
    </section>
  );
}
