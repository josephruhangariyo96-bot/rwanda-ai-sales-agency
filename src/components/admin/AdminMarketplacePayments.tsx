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
  preferred_payment_method: "momo" | "airtel" | "card" | "crypto";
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
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const dataQuery = useQuery({
    queryKey: ["admin-marketplace-payments"],
    queryFn: async () => {
      const [ordersResult, paymentsResult] = await Promise.all([
        db
          .from("orders")
          .select(
            "id,order_number,customer_name,customer_email,service,total_amount,currency,preferred_payment_method,status",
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
      toast.error("Select an order.");
      return;
    }
    const selectedOrder = orders.find((order) => order.id === orderId);
    if (!selectedOrder) {
      toast.error("The selected order could not be found.");
      return;
    }
    if (!["momo", "crypto"].includes(selectedOrder.preferred_payment_method)) {
      toast.error(
        "This customer selected Airtel Money or Visa/Mastercard. Activate the approved gateway before issuing this payment request.",
      );
      return;
    }
    setBusy("create");
    try {
      const { data, error } = await db.rpc("admin_create_marketplace_payment_request", {
        p_order_id: orderId,
        p_method: selectedOrder.preferred_payment_method,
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
          ? "Payment verified; platform revenue recorded."
          : "Payment rejected.",
      );
      await queryClient.invalidateQueries({ queryKey: ["admin-marketplace-payments"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not review payment.");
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
          Create payment requests only after agreeing the quotation and platform fee. Verify funds
          in the receiving account before approving.
        </p>
      </div>
      <form onSubmit={createRequest} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
                  {Number(o.total_amount).toFixed(2)} · prefers{" "}
                  {{ momo: "MTN MoMo", airtel: "Airtel Money", card: "Visa / Mastercard", crypto: "USDT TRC20" }[o.preferred_payment_method]}
                </option>
              ))}
          </select>
        </label>
        <div className="rounded-md border border-input bg-background px-3 py-2 text-sm">
          Customer's chosen method:{" "}
          <strong>
            {(() => {
              const selected = orders.find((order) => order.id === orderId);
              return selected
                ? {
                    momo: "MTN MoMo",
                    airtel: "Airtel Money",
                    card: "Visa / Mastercard",
                    crypto: "USDT TRC20",
                  }[selected.preferred_payment_method]
                : "Select an order";
            })()}
          </strong>
        </div>
        <p className="text-xs text-muted-foreground sm:col-span-2 lg:col-span-3">
          Customer preference is recorded above. Card and Airtel checkout must be activated with an approved gateway before issuing those payment requests.
        </p>
        <div className="flex items-center rounded-md border border-input bg-background px-3 text-sm">
          Platform commission: <strong className="ml-2">20%</strong>
        </div>
        <div className="sm:col-span-2 lg:col-span-4">
          <Button
            type="submit"
            disabled={
              busy === "create" ||
              dataQuery.isPending ||
              !orderId ||
              !["momo", "crypto"].includes(
                orders.find((order) => order.id === orderId)?.preferred_payment_method ?? "",
              )
            }
          >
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
                  · {payment.method === "momo" ? "MTN MoMo" : "USDT TRC20"} · platform fee{" "}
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
        Revenue is recorded only after manual verification. Platform fee and provider settlement are
        stored separately; no pending proof is counted as income.
      </p>
    </section>
  );
}
