import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";

type Deposit = {
  id: string;
  user_id: string;
  currency: string;
  amount: number | string;
  method: string;
  payer_reference: string;
  status: string;
  created_at: string;
};
type Withdrawal = {
  id: string;
  user_id: string;
  currency: string;
  amount: number | string;
  method: string;
  destination: string;
  status: string;
  created_at: string;
  source_currency?: string | null;
  source_amount?: number | string | null;
  conversion_quote_id?: string | null;
};
const db = supabase as unknown as SupabaseClient;

export function AdminWalletReview() {
  const client = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [providerRefs, setProviderRefs] = useState<Record<string, string>>({});
  const [quoteTarget, setQuoteTarget] = useState<"RWF" | "USDT">("RWF");
  const [quoteRate, setQuoteRate] = useState("");
  const [quoteSourceLabel, setQuoteSourceLabel] = useState("");
  const [quoteSourceUrl, setQuoteSourceUrl] = useState("");
  const [quoteValidityHours, setQuoteValidityHours] = useState("12");
  const requests = useQuery({
    queryKey: ["admin-wallet-requests"],
    queryFn: async () => {
      const [deposits, withdrawals] = await Promise.all([
        db
          .from("wallet_deposit_requests")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(100),
        db
          .from("wallet_withdrawal_requests")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(100),
      ]);
      if (deposits.error) throw deposits.error;
      if (withdrawals.error) throw withdrawals.error;
      return {
        deposits: (deposits.data ?? []) as Deposit[],
        withdrawals: (withdrawals.data ?? []) as Withdrawal[],
      };
    },
    refetchInterval: 30_000,
  });

  const reviewDeposit = async (item: Deposit, approve: boolean) => {
    setBusy(item.id);
    try {
      const { error } = await db.rpc("wallet_admin_review_deposit", {
        p_request: item.id,
        p_approve: approve,
        p_note: notes[item.id] ?? null,
      } as never);
      if (error) throw error;
      toast.success(approve ? "Deposit approved; ledger credit recorded." : "Deposit rejected.");
      await client.invalidateQueries({ queryKey: ["admin-wallet-requests"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Deposit review failed.");
    } finally {
      setBusy(null);
    }
  };

  const reviewWithdrawal = async (item: Withdrawal, paid: boolean) => {
    const reference = (providerRefs[item.id] ?? "").trim();
    if (paid && reference.length < 4) {
      toast.error("Enter the real MTN MoMo or blockchain payout reference before marking paid.");
      return;
    }
    setBusy(item.id);
    try {
      const { error } = await db.rpc("wallet_admin_review_withdrawal", {
        p_request: item.id,
        p_paid: paid,
        p_provider_reference: paid ? reference : null,
        p_note: notes[item.id] ?? null,
      } as never);
      if (error) throw error;
      toast.success(
        paid
          ? "Withdrawal marked paid with provider reference."
          : "Withdrawal rejected and reserved balance refunded.",
      );
      await client.invalidateQueries({ queryKey: ["admin-wallet-requests"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Withdrawal review failed.");
    } finally {
      setBusy(null);
    }
  };

  const publishConversionQuote = async () => {
    const rate = Number(quoteRate);
    if (
      !Number.isFinite(rate) ||
      rate <= 0 ||
      !quoteSourceLabel.trim() ||
      !quoteSourceUrl.trim().startsWith("https://")
    ) {
      toast.error("Enter a positive rate and a verified HTTPS source.");
      return;
    }
    setBusy("conversion-quote");
    try {
      const validUntil = new Date(
        Date.now() + Number(quoteValidityHours) * 60 * 60 * 1000,
      ).toISOString();
      const { error } = await db.rpc("admin_set_wallet_conversion_quote", {
        p_target_currency: quoteTarget,
        p_rate: rate,
        p_source_label: quoteSourceLabel.trim(),
        p_source_url: quoteSourceUrl.trim(),
        p_valid_until: validUntil,
      } as never);
      if (error) throw error;
      toast.success("USD conversion quote published for member withdrawals.");
      setQuoteRate("");
      setQuoteSourceLabel("");
      setQuoteSourceUrl("");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Conversion quote could not be published.",
      );
    } finally {
      setBusy(null);
    }
  };

  const deposits = requests.data?.deposits ?? [];
  const withdrawals = requests.data?.withdrawals ?? [];
  const pendingDeposits = deposits.filter((item) => item.status === "pending");
  const pendingWithdrawals = withdrawals.filter((item) => item.status === "pending");

  return (
    <section className="space-y-6">
      <header>
        <h2 className="text-xl font-bold">Member wallet — deposit & withdrawal review</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Verify every payment in the receiving MTN account or on the official TRON explorer before
          approving. Never approve from a screenshot alone. Mark a withdrawal paid only after the
          payout has actually been sent.
        </p>
        <p className="mt-2 text-sm">
          Pending deposits: <strong>{pendingDeposits.length}</strong> · Pending withdrawals:{" "}
          <strong>{pendingWithdrawals.length}</strong>
        </p>
      </header>
      <section className="space-y-4 rounded-xl border bg-card p-4">
        <div>
          <h3 className="font-semibold">Publish USD conversion rate</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Publish a verified source rate for up to 24 hours. Members can use it to
            convert USD wallet earnings into RWF or USDT before requesting a payout.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label>Target currency</Label>
            <select
              className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              value={quoteTarget}
              onChange={(event) =>
                setQuoteTarget(event.target.value as "RWF" | "USDT")
              }
            >
              <option value="RWF">RWF — MTN MoMo</option>
              <option value="USDT">USDT — TRC20</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label>Target units per 1 USD</Label>
            <Input
              type="number"
              min="0.00000001"
              step="any"
              value={quoteRate}
              onChange={(event) => setQuoteRate(event.target.value)}
              required
            />
          </div>
          <div className="space-y-1">
            <Label>Rate source name</Label>
            <Input
              value={quoteSourceLabel}
              onChange={(event) => setQuoteSourceLabel(event.target.value)}
              maxLength={120}
              placeholder="Verified bank or exchange source"
              required
            />
          </div>
          <div className="space-y-1">
            <Label>Rate source HTTPS URL</Label>
            <Input
              type="url"
              value={quoteSourceUrl}
              onChange={(event) => setQuoteSourceUrl(event.target.value)}
              placeholder="https://…"
              required
            />
          </div>
          <div className="space-y-1">
            <Label>Quote validity</Label>
            <select
              className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              value={quoteValidityHours}
              onChange={(event) => setQuoteValidityHours(event.target.value)}
            >
              <option value="1">1 hour</option>
              <option value="6">6 hours</option>
              <option value="12">12 hours</option>
              <option value="24">24 hours</option>
            </select>
          </div>
        </div>
        <Button
          type="button"
          onClick={() => void publishConversionQuote()}
          disabled={
            busy !== null ||
            !quoteRate ||
            !quoteSourceLabel.trim() ||
            !quoteSourceUrl.trim().startsWith("https://")
          }
        >
          {busy === "conversion-quote" ? "Publishing…" : "Publish verified quote"}
        </Button>
      </section>
      {requests.isPending ? (
        <p>Loading wallet requests…</p>
      ) : requests.isError ? (
        <p role="alert" className="text-sm text-destructive">
          Wallet requests could not be loaded. Confirm the wallet migrations are installed and the
          signed-in user has admin access.
        </p>
      ) : (
        <>
          <div className="space-y-3">
            <h3 className="font-semibold">Deposit requests</h3>
            {pendingDeposits.map((item) => (
              <article key={item.id} className="space-y-3 rounded-xl border bg-card p-4">
                <div className="flex flex-wrap justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs">{item.id}</p>
                    <p className="text-sm">Member: {item.user_id}</p>
                  </div>
                  <span className="rounded-full bg-muted px-3 py-1 text-xs">{item.status}</span>
                </div>
                <p className="font-semibold">
                  {item.currency} {Number(item.amount).toLocaleString()} ·{" "}
                  {item.method === "momo" ? "MTN MoMo" : "USDT TRC20"}
                </p>
                <p className="break-all text-sm">
                  Submitted payment reference: <strong>{item.payer_reference}</strong>
                </p>
                <p className="text-xs text-muted-foreground">
                  Submitted {new Date(item.created_at).toLocaleString()}
                </p>
                <div className="space-y-1">
                  <Label>Private admin note</Label>
                  <Textarea
                    rows={2}
                    maxLength={2000}
                    value={notes[item.id] ?? ""}
                    onChange={(e) => setNotes((old) => ({ ...old, [item.id]: e.target.value }))}
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    disabled={busy === item.id}
                    onClick={() => void reviewDeposit(item, true)}
                  >
                    Approve verified deposit
                  </Button>
                  <Button
                    variant="outline"
                    disabled={busy === item.id}
                    onClick={() => void reviewDeposit(item, false)}
                  >
                    Reject
                  </Button>
                </div>
              </article>
            ))}
            {!pendingDeposits.length && (
              <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                No pending deposits.
              </p>
            )}
          </div>
          <div className="space-y-3">
            <h3 className="font-semibold">Withdrawal requests</h3>
            {pendingWithdrawals.map((item) => (
              <article key={item.id} className="space-y-3 rounded-xl border bg-card p-4">
                <div className="flex flex-wrap justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs">{item.id}</p>
                    <p className="text-sm">Member: {item.user_id}</p>
                  </div>
                  <span className="rounded-full bg-muted px-3 py-1 text-xs">{item.status}</span>
                </div>
                <p className="font-semibold">
                  {item.currency} {Number(item.amount).toLocaleString()} ·{" "}
                  {item.method === "momo" ? "MTN MoMo" : "USDT TRC20"}
                </p>
                {item.conversion_quote_id && (
                  <p className="text-xs text-muted-foreground">
                    Converted from {item.source_currency}{" "}
                    {Number(item.source_amount).toLocaleString()} USD · Quote{" "}
                    {item.conversion_quote_id}
                  </p>
                )}
                <p className="break-all text-sm">
                  Payout destination: <strong>{item.destination}</strong>
                </p>
                <div className="space-y-1">
                  <Label>Provider payout reference (required to mark paid)</Label>
                  <Input
                    maxLength={160}
                    value={providerRefs[item.id] ?? ""}
                    onChange={(e) =>
                      setProviderRefs((old) => ({ ...old, [item.id]: e.target.value }))
                    }
                    placeholder="Real MoMo transaction ID or TRON transaction reference"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Private admin note</Label>
                  <Textarea
                    rows={2}
                    maxLength={2000}
                    value={notes[item.id] ?? ""}
                    onChange={(e) => setNotes((old) => ({ ...old, [item.id]: e.target.value }))}
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    disabled={busy === item.id || (providerRefs[item.id] ?? "").trim().length < 4}
                    onClick={() => void reviewWithdrawal(item, true)}
                  >
                    Confirm payout sent
                  </Button>
                  <Button
                    variant="outline"
                    disabled={busy === item.id}
                    onClick={() => void reviewWithdrawal(item, false)}
                  >
                    Reject and refund
                  </Button>
                </div>
              </article>
            ))}
            {!pendingWithdrawals.length && (
              <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                No pending withdrawals.
              </p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
