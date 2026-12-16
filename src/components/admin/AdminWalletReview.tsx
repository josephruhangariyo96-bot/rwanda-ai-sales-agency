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
};
const db = supabase as unknown as SupabaseClient;

export function AdminWalletReview() {
  const client = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [providerRefs, setProviderRefs] = useState<Record<string, string>>({});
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
