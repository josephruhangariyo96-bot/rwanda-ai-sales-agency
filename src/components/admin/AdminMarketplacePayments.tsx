import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

type OrderOption = {
  id: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  service: string;
  total_amount: number;
  currency: string;
  status: string;
};
type MarketPayment = {
  id: string;
  order_id: string;
  reference: string;
  method: string;
  amount: number;
  currency: string;
  platform_fee_bps: number;
  status: string;
  transaction_reference: string | null;
  payer_number: string | null;
  created_at: string;
  submitted_at: string | null;
  admin_notes: string | null;
};
const db = supabase as unknown as SupabaseClient;

export function AdminMarketplacePayments() {
  const queryClient = useQueryClient();
  const [orderId, setOrderId] = useState("");
  const [method, setMethod] = useState("momo");
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [completionEvidence, setCompletionEvidence] = useState<Record<string, string>>({});

  const dataQuery = useQuery({
    queryKey: ["admin-marketplace-payments"],
    queryFn: async () => {
      const [ordersResult, paymentsResult] = await Promise.all([
        db
          .from("orders")
          .select(
            "id,order_number,customer_name,customer_email,service,total_amount,currency,status",
          )
          .gt("total_amount", 0)
          .order("created_at", { ascending: false })
          .limit(200),
        db
          .from("marketplace_order_payments")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(200),
      ]);
      if (ordersResult.error) throw ordersResult.error;
      if (paymentsResult.error) throw paymentsResult.error;
      return {
        orders: (ordersResult.data ?? []) as OrderOption[],
        payments: (paymentsResult.data ?? []) as MarketPayment[],
      };
    },
  });

  const createRequest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!orderId) {
      toast.error("Select an order before creating a payment request.");
      return;
    }
    setBusy("create");
    try {
      const { data, error } = await db.rpc("admin_create_marketplace_payment_request", {
        p_order_id: orderId,
        p_method: method,
        p_platform_fee_bps: 2000,
      } as never);
      if (error) throw error;
      const result = data as unknown as { ok?: boolean; reference?: string };
      if (!result?.ok) throw new Error("Payment request was not created.");
      toast.success(`Payment request ${result.reference} created.`);
      setOrderId("");
      await queryClient.invalidateQueries({ queryKey: ["admin-marketplace-payments"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create payment request.");
    } finally {
      setBusy(null);
    }
  };

  const review = async (payment: MarketPayment, status: "verified" | "rejected") => {
    setBusy(payment.id);
    try {
      const { data, error } = await db.rpc("admin_update_marketplace_order_payment", {
        p_payment_id: payment.id,
        p_status: status,
        p_admin_notes: notes[payment.id] ?? "",
      } as never);
      if (error) throw error;
      const result = data as unknown as { ok?: boolean };
      if (!result?.ok) throw new Error("Payment review failed.");
      toast.success(
        status === "verified"
          ? "Payment verified; order is ready for fulfillment. Commission is recorded after completion."
          : "Payment rejected.",
      );
      await queryClient.invalidateQueries({ queryKey: ["admin-marketplace-payments"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not review payment.");
    } finally {
      setBusy(null);
    }
  };

  const completeOrder = async (orderId: string) => {
    const evidence = (completionEvidence[orderId] ?? "").trim();
    if (evidence.length < 12 || evidence.length > 2000) {
      toast.error("Add a completion note or evidence reference (12–2000 characters).");
      return;
    }
    setBusy(orderId);
    try {
      const { data, error } = await db.rpc("admin_complete_marketplace_order", {
        p_order_id: orderId,
        p_completion_evidence: evidence,
      } as never);
      if (error) throw error;
      const result = data as unknown as {
        ok?: boolean;
        already_recorded?: boolean;
        commission_amount?: number;
        seller_settlement_amount?: number;
        currency?: string;
      };
      if (!result?.ok) throw new Error("Order completion was not recorded.");
      setCompletionEvidence((old) => {
        const next = { ...old };
        delete next[orderId];
        return next;
      });
      toast.success(
        result.already_recorded
          ? "Order was already completed; commission remains recorded once."
          : `Order completed. Agency commission: ${result.commission_amount} ${result.currency}.`,
      );
      await queryClient.invalidateQueries({ queryKey: ["admin-marketplace-payments"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not complete order.");
    } finally {
      setBusy(null);
    }
  };

  const orders = dataQuery.data?.orders ?? [];
  const payments = dataQuery.data?.payments ?? [];
  return (
    <section className="space-y-4 rounded-2xl border border-primary/25 bg-primary/5 p-5">
      <div>
        <h2 className="text-lg font-bold">AI Market order payments & platform revenue</h2>
        <p className="text-sm text-muted-foreground">
          Create payment requests only after agreeing the quotation. The agency commission is fixed
          at 20% for eligible completed sales. Verify funds in the receiving account before
          approving.
        </p>
      </div>
      <form onSubmit={createRequest} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="space-y-1 text-sm sm:col-span-2">
          <span>Quoted order</span>
          <select
            value={orderId}
            onChange={(e) => setOrderId(e.target.value)}
            required
            className="h-10 w-full rounded-md border border-input bg-background px-3"
          >
            <option value="">Select order…</option>
            {orders
              .filter((o) => o.status !== "cancelled" && o.status !== "completed")
              .map((o) => (
                <option key={o.id} value={o.id}>
                  {o.order_number} · {o.customer_name} · {o.currency}{" "}
                  {Number(o.total_amount).toFixed(2)}
                </option>
              ))}
          </select>
        </label>
        <label className="space-y-1 text-sm">
          <span>Payment method</span>
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            className="h-10 w-full rounded-md border border-input bg-background px-3"
          >
            <option value="momo">MTN MoMo</option>
            <option value="crypto">USDT / Crypto</option>
          </select>
        </label>
        <label className="space-y-1 text-sm">
          <span>Agency commission</span>
          <div
            aria-label="Fixed agency commission: 20 percent"
            className="flex h-10 items-center rounded-md border border-input bg-muted px-3 font-semibold"
          >
            20% — eligible completed sales only
          </div>
        </label>
        <div className="sm:col-span-2 lg:col-span-4">
          <Button type="submit" disabled={busy === "create" || dataQuery.isPending}>
            {busy === "create" ? "Creating…" : "Create customer payment request"}
          </Button>
        </div>
      </form>
      {dataQuery.isPending ? (
        <p className="text-sm">Loading AI Market payments…</p>
      ) : dataQuery.isError ? (
        <p role="alert" className="text-sm text-destructive">
          Could not load marketplace payment records. Check admin access and RLS.
        </p>
      ) : (
        <div className="space-y-3">
          <h3 className="font-semibold">Payment proofs for review</h3>
          {payments.map((payment) => {
            const order = orders.find((item) => item.id === payment.order_id);
            return (
              <article key={payment.id} className="rounded-xl border bg-card p-4">
                <div className="flex flex-wrap justify-between gap-2">
                  <div>
                    <p className="font-mono font-semibold">{payment.reference}</p>
                    <p className="text-sm text-muted-foreground">
                      {order?.customer_name ?? "Customer"} · {order?.service ?? "Order"}
                    </p>
                  </div>
                  <span className="rounded-full bg-muted px-3 py-1 text-xs">{payment.status}</span>
                </div>
                <p className="mt-2 text-sm">
                  <strong>
                    {payment.currency} {Number(payment.amount).toFixed(2)}
                  </strong>{" "}
                  · {payment.method === "momo" ? "MTN MoMo" : "Crypto"} · platform fee{" "}
                  {(payment.platform_fee_bps / 100).toFixed(1)}%
                </p>
                {payment.transaction_reference && (
                  <p className="mt-1 break-all text-sm">
                    Transaction: {payment.transaction_reference}
                  </p>
                )}
                {payment.payer_number && (
                  <p className="mt-1 text-sm">Payer: {payment.payer_number}</p>
                )}
                {payment.status === "verified" &&
                  order &&
                  ["confirmed", "in_progress"].includes(order.status) && (
                    <div className="mt-3">
                      <label className="mb-2 block space-y-1 text-sm">
                        <span className="font-medium">
                          Fulfillment evidence / completion note (required)
                        </span>
                        <textarea
                          value={completionEvidence[order.id] ?? ""}
                          onChange={(e) =>
                            setCompletionEvidence((old) => ({ ...old, [order.id]: e.target.value }))
                          }
                          minLength={12}
                          maxLength={2000}
                          rows={3}
                          required
                          placeholder="Describe what was delivered, when, and add a verifiable evidence reference if available."
                          className="w-full rounded-md border border-input bg-background p-2 text-sm"
                        />
                      </label>
                      <p className="mb-2 text-sm text-muted-foreground">
                        Verify the delivered service and keep the note factual. Commission is
                        recorded only after this step.
                      </p>
                      <Button
                        size="sm"
                        disabled={busy === order.id}
                        onClick={() => void completeOrder(order.id)}
                      >
                        {busy === order.id
                          ? "Completing…"
                          : "Mark service delivered & complete order"}
                      </Button>
                    </div>
                  )}
                {payment.status === "submitted" && (
                  <div className="mt-3 space-y-2">
                    <textarea
                      value={notes[payment.id] ?? ""}
                      onChange={(e) =>
                        setNotes((old) => ({ ...old, [payment.id]: e.target.value }))
                      }
                      maxLength={2000}
                      rows={2}
                      placeholder="Private review note"
                      className="w-full rounded-md border border-input bg-background p-2 text-sm"
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        disabled={busy === payment.id}
                        onClick={() => void review(payment, "verified")}
                      >
                        Verify received payment
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy === payment.id}
                        onClick={() => void review(payment, "rejected")}
                      >
                        Reject proof
                      </Button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
          {!payments.length && (
            <p className="rounded-lg border border-dashed p-5 text-sm text-muted-foreground">
              No AI Market payment requests yet.
            </p>
          )}
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        {"Payment verification does not record commission. The 20% agency commission is " +
          "recorded once only after an eligible order is fulfilled and an administrator " +
          "marks it completed. Deposits, transfers, withdrawals and provider fees are excluded."}
      </p>
    </section>
  );
}
