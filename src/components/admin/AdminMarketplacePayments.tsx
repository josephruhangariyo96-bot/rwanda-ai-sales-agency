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
  description?: string | null;
  quantity?: number | null;
  total_amount: number;
  currency: string;
  preferred_payment_method: "momo" | "crypto";
  status: string;
  quote_status: string;
  quote_expires_at: string | null;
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
type SellerSettlement = {
  id: string;
  order_id: string;
  seller_id: string;
  gross_amount: number;
  platform_fee_amount: number;
  seller_amount: number;
  currency: string;
  status: "pending" | "paid" | "reversed";
  payout_reference: string | null;
  created_at: string;
};
const db = supabase as unknown as SupabaseClient;
const commissionDisplayClassName = [
  "flex h-10 items-center rounded-md border border-input bg-muted",
  "px-3 font-semibold",
].join(" ");

// prettier-ignore
export function AdminMarketplacePayments() {
  const queryClient = useQueryClient();
  const [orderId, setOrderId] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [unitPrices, setUnitPrices] = useState<Record<string, string>>({});
  const [quoteNotes, setQuoteNotes] = useState<Record<string, string>>({});
  const [completionEvidence, setCompletionEvidence] = useState<Record<string, string>>({});
  const [sellerPayoutReferences, setSellerPayoutReferences] = useState<Record<string, string>>({});

  const dataQuery = useQuery({
    queryKey: ["admin-marketplace-payments"],
    queryFn: async () => {
      const [ordersResult, paymentsResult, sellerSettlementsResult] = await Promise.all([
        db
          .from("orders")
          .select(
            "id,order_number,customer_name,customer_email,service,description,quantity,total_amount,currency,preferred_payment_method,status,quote_status,quote_expires_at",
          )
          .order("created_at", { ascending: false })
          .limit(200),
        db
          .from("marketplace_order_payments")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(200),
        db
          .from("marketplace_seller_settlements")
          .select("id,order_id,seller_id,gross_amount,platform_fee_amount,seller_amount,currency,status,payout_reference,created_at")
          .order("created_at", { ascending: false })
          .limit(200),
      ]);
      if (ordersResult.error) throw ordersResult.error;
      if (paymentsResult.error) throw paymentsResult.error;
      if (sellerSettlementsResult.error) throw sellerSettlementsResult.error;
      return {
        orders: (ordersResult.data ?? []) as OrderOption[],
        payments: (paymentsResult.data ?? []) as MarketPayment[],
        sellerSettlements: (sellerSettlementsResult.data ?? []) as SellerSettlement[],
      };
    },
  });

  const createRequest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!orderId) {
      toast.error("Select an order before creating a payment request.");
      return;
    }
    const selectedOrder = orders.find((order) => order.id === orderId);
    if (!selectedOrder) {
      toast.error("The selected order could not be found.");
      return;
    }
    if (selectedOrder.quote_status !== "accepted") {
      toast.error("The customer must accept the quotation before payment.");
      return;
    }
    setBusy("create");
    try {
      const { data, error } = await db.rpc(
        "admin_create_marketplace_payment_request",
        {
          p_order_id: orderId,
          p_method: selectedOrder.preferred_payment_method,
          p_platform_fee_bps: 2000,
        } as never,
      );
      if (error) throw error;
      const result = data as unknown as { ok?: boolean; reference?: string };
      if (!result?.ok) throw new Error("Payment request was not created.");
      toast.success(`Payment request ${result.reference} created.`);
      setOrderId("");
      await queryClient.invalidateQueries({
        queryKey: ["admin-marketplace-payments"],
      });
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not create payment request.",
      );
    } finally {
      setBusy(null);
    }
  };

  const saveQuote = async (order: OrderOption) => {
    const unitPrice = Number(unitPrices[order.id] ?? "");
    const maxDecimals = order.preferred_payment_method === "momo" ? 0 : 6;
    const decimalPlaces = unitPrice.toString().split(".")[1]?.length ?? 0;
    if (!Number.isFinite(unitPrice) || unitPrice <= 0 || decimalPlaces > maxDecimals) {
      toast.error(maxDecimals === 0 ? "RWF unit prices must be whole numbers." : "USDT unit prices support up to six decimal places.");
      return;
    }
    setBusy("quote:" + order.id);
    try {
      const { data, error } = await db.rpc("admin_set_marketplace_order_quote", { p_order_id: order.id, p_unit_price: unitPrice, p_quote_note: quoteNotes[order.id] ?? "" } as never);
      if (error) throw error;
      const result = data as unknown as { ok?: boolean; total_amount?: number; currency?: string };
      if (!result?.ok) throw new Error("Quotation was not saved.");
      toast.success("Quotation saved: " + result.currency + " " + Number(result.total_amount).toFixed(2));
      await queryClient.invalidateQueries({ queryKey: ["admin-marketplace-payments"] });
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save quotation."); }
    finally { setBusy(null); }
  };
  const review = async (
    payment: MarketPayment,
    status: "verified" | "rejected",
  ) => {
    setBusy(payment.id);
    try {
      const { data, error } = await db.rpc(
        "admin_update_marketplace_order_payment",
        {
          p_payment_id: payment.id,
          p_status: status,
          p_admin_notes: notes[payment.id] ?? "",
        } as never,
      );
      if (error) throw error;
      const result = data as unknown as { ok?: boolean };
      if (!result?.ok) throw new Error("Payment review failed.");
      toast.success(
        status === "verified"
          ? "Payment verified; order confirmed."
          : "Payment rejected.",
      );
      await queryClient.invalidateQueries({
        queryKey: ["admin-marketplace-payments"],
      });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not review payment.",
      );
    } finally {
      setBusy(null);
    }
  };

  const completeOrder = async (orderId: string) => {
    const evidence = (completionEvidence[orderId] ?? "").trim();
    if (evidence.length < 12 || evidence.length > 2000) {
      toast.error("Add a factual fulfillment note or evidence reference (12–2000 characters).");
      return;
    }
    setBusy("complete:" + orderId);
    try {
      const { data, error } = await db.rpc("admin_complete_marketplace_order", {
        p_order_id: orderId,
        p_completion_evidence: evidence,
      } as never);
      if (error) throw error;
      const result = data as unknown as { ok?: boolean; already_recorded?: boolean; commission_amount?: number; currency?: string };
      if (!result?.ok) throw new Error("Order completion was not recorded.");
      setCompletionEvidence((old) => { const next = { ...old }; delete next[orderId]; return next; });
      toast.success(result.already_recorded ? "Order was already completed; commission remains recorded once." : "Order completed and commission recorded once.");
      await refreshPayments();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not complete order.");
    } finally {
      setBusy(null);
    }
  };

  const markSellerSettlementPaid = async (settlement: SellerSettlement) => {
    const payoutReference = (sellerPayoutReferences[settlement.id] ?? "").trim();
    if (payoutReference.length < 5 || payoutReference.length > 160) {
      toast.error("Enter the real external payout reference (5–160 characters).");
      return;
    }
    setBusy("seller-payout:" + settlement.id);
    try {
      const { data, error } = await db.rpc("admin_mark_marketplace_seller_settlement_paid", {
        p_settlement_id: settlement.id,
        p_payout_reference: payoutReference,
      } as never);
      if (error) throw error;
      const result = data as unknown as { ok?: boolean; status?: string };
      if (!result?.ok || result.status !== "paid") throw new Error("Seller payout confirmation was not recorded.");
      setSellerPayoutReferences((old) => { const next = { ...old }; delete next[settlement.id]; return next; });
      toast.success("Seller payout evidence recorded. This confirms an external transfer; it does not send money.");
      await refreshPayments();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not record seller payout evidence.");
    } finally {
      setBusy(null);
    }
  };

  const refreshPayments = async () => {
    await queryClient.invalidateQueries({
      queryKey: ["admin-marketplace-payments"],
    });
  };
  const orders = dataQuery.data?.orders ?? [];
  const payments = dataQuery.data?.payments ?? [];
  const sellerSettlements = dataQuery.data?.sellerSettlements ?? [];
  // prettier-ignore
  return (
    <section className="space-y-4 rounded-2xl border border-primary/25 bg-primary/5 p-5">
      <div>
        <h2 className="text-lg font-bold">
          AI Market order payments & platform revenue
        </h2>
        <p className="text-sm text-muted-foreground">
          Create payment requests only after agreeing the quotation. The agency
          commission is fixed at 20% for eligible completed sales. Verify funds
          in the receiving account before approving.
        </p>
      </div>
      <form
        onSubmit={createRequest}
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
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
              .filter((o) => o.status !== "cancelled" && o.status !== "completed" && o.quote_status === "accepted")
              .map((o) => (
                <option key={o.id} value={o.id}>
                  {o.order_number} · {o.customer_name} · {o.currency}{" "}
                  {Number(o.total_amount).toFixed(2)}
                </option>
              ))}
          </select>
        </label>
        <div className="rounded-md border border-input bg-muted px-3 py-2 text-sm">
          Customer's chosen payment method:{" "}
          <strong>
            {orders.find((order) => order.id === orderId)
              ?.preferred_payment_method === "crypto"
              ? "USDT TRC20"
              : "MTN MoMo"}
          </strong>
        </div>
        <label className="space-y-1 text-sm">
          <span>Agency commission</span>
          <div
            aria-label="Fixed agency commission: 20 percent"
            className={commissionDisplayClassName}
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
          Could not load marketplace payment records. Check admin access and
          RLS.
        </p>
      ) : (
        <div className="space-y-3">
          <h3 className="font-semibold">Payment proofs for review</h3>
          <h3 className="font-semibold">Customer quotations</h3>
          {orders.filter((order) => order.status !== "cancelled" && order.status !== "completed").map((order) => (
            <article key={order.id} className="rounded-xl border bg-card p-4">
              <div className="flex flex-wrap justify-between gap-2">
                <div>
                  <p className="font-mono font-semibold">{order.order_number}</p>
                  <p className="text-sm text-muted-foreground">{order.customer_name} · {order.service}</p>
                  <p className="text-xs text-muted-foreground">{order.customer_email} · Quantity: {order.quantity ?? 1} · Preferred payment: {order.preferred_payment_method === "crypto" ? "USDT TRC20" : "MTN MoMo"}</p>
                  {order.description && <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{order.description}</p>}
                </div>
                <span className="rounded-full bg-muted px-3 py-1 text-xs">{order.quote_status}</span>
              </div>
              {order.quote_status === "accepted" ? (
                <p className="mt-2 text-sm font-medium">Accepted: {order.currency} {Number(order.total_amount).toFixed(2)}</p>
              ) : (
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <label className="space-y-1 text-sm">
                    <span>Unit price ({order.preferred_payment_method === "crypto" ? "USDT" : "RWF"})</span>
                    <input type="number" min={order.preferred_payment_method === "momo" ? 1 : 0.000001} step={order.preferred_payment_method === "momo" ? 1 : 0.000001} value={unitPrices[order.id] ?? ""} onChange={(event) => setUnitPrices((old) => ({ ...old, [order.id]: event.target.value }))} className="h-10 w-full rounded-md border border-input bg-background px-3" />
                  </label>
                  <label className="space-y-1 text-sm">
                    <span>Quotation note (optional)</span>
                    <input maxLength={1000} value={quoteNotes[order.id] ?? ""} onChange={(event) => setQuoteNotes((old) => ({ ...old, [order.id]: event.target.value }))} className="h-10 w-full rounded-md border border-input bg-background px-3" />
                  </label>
                  <div className="sm:col-span-2">
                    <Button size="sm" disabled={busy === "quote:" + order.id} onClick={() => void saveQuote(order)}>{busy === "quote:" + order.id ? "Saving…" : "Set / update quotation (7 days)"}</Button>
                  </div>
                </div>
              )}
              {order.quote_expires_at && <p className="mt-2 text-xs text-muted-foreground">Expires: {new Date(order.quote_expires_at).toLocaleString()}</p>}
            </article>
          ))}
          {payments.map((payment) => {
            const order = orders.find((item) => item.id === payment.order_id);
            return (
              <article
                key={payment.id}
                className="rounded-xl border bg-card p-4"
              >
                <div className="flex flex-wrap justify-between gap-2">
                  <div>
                    <p className="font-mono font-semibold">{payment.reference}</p>
                    <p className="text-sm text-muted-foreground">
                      {order?.customer_name ?? "Customer"} ·{" "}
                      {order?.service ?? "Order"}
                    </p>
                  </div>
                  <span className="rounded-full bg-muted px-3 py-1 text-xs">
                    {payment.status}
                  </span>
                </div>
                <p className="mt-2 text-sm">
                  <strong>
                    {payment.currency} {Number(payment.amount).toFixed(2)}
                  </strong>{" "}
                  · {payment.method === "momo" ? "MTN MoMo" : "Crypto"} ·
                  platform fee {(payment.platform_fee_bps / 100).toFixed(1)}%
                </p>
                {payment.transaction_reference && (
                  <p className="mt-1 break-all text-sm">
                    Transaction: {payment.transaction_reference}
                  </p>
                )}
                {payment.payer_number && (
                  <p className="mt-1 text-sm">Payer: {payment.payer_number}</p>
                )}
                {payment.status === "verified" && order && ["confirmed", "in_progress"].includes(order.status) && (
                  <div className="mt-3 space-y-2">
                    <label className="block space-y-1 text-sm">
                      <span className="font-medium">Fulfillment evidence / completion note (required)</span>
                      <textarea
                        value={completionEvidence[order.id] ?? ""}
                        onChange={(e) => setCompletionEvidence((old) => ({ ...old, [order.id]: e.target.value }))}
                        minLength={12}
                        maxLength={2000}
                        rows={3}
                        required
                        placeholder="Describe what was delivered and when; include a verifiable evidence reference where available."
                        className="w-full rounded-md border border-input bg-background p-2 text-sm"
                      />
                    </label>
                    <Button size="sm" disabled={busy === "complete:" + order.id} onClick={() => void completeOrder(order.id)}>
                      {busy === "complete:" + order.id ? "Completing…" : "Confirm fulfillment & complete order"}
                    </Button>
                  </div>
                )}
                {payment.status === "submitted" && (
                  <div className="mt-3 space-y-2">
                    <textarea
                      value={notes[payment.id] ?? ""}
                      onChange={(e) =>
                        setNotes((old) => ({
                          ...old,
                          [payment.id]: e.target.value,
                        }))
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
          <section className="space-y-3 border-t pt-4">
            <div>
              <h3 className="font-semibold">Multi-vendor seller settlements</h3>
              <p className="text-xs text-muted-foreground">20% platform fee and 80% seller proceeds are created only after verified payment revenue. Record a payout reference only after the seller has actually been paid externally.</p>
            </div>
            {sellerSettlements.map((settlement) => (
              <article key={settlement.id} className="space-y-2 rounded-xl border bg-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-mono text-xs">{settlement.id}</p>
                  <span className="rounded-full bg-muted px-3 py-1 text-xs">{settlement.status}</span>
                </div>
                <p className="break-all text-xs text-muted-foreground">Order: {settlement.order_id} · Seller: {settlement.seller_id}</p>
                <div className="grid gap-2 text-sm sm:grid-cols-3">
                  <p>Gross: <strong>{settlement.currency} {Number(settlement.gross_amount).toFixed(2)}</strong></p>
                  <p>Platform 20%: <strong>{settlement.currency} {Number(settlement.platform_fee_amount).toFixed(2)}</strong></p>
                  <p>Seller 80%: <strong>{settlement.currency} {Number(settlement.seller_amount).toFixed(2)}</strong></p>
                </div>
                {settlement.status === "pending" ? (
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      value={sellerPayoutReferences[settlement.id] ?? ""}
                      onChange={(event) => setSellerPayoutReferences((old) => ({ ...old, [settlement.id]: event.target.value }))}
                      minLength={5}
                      maxLength={160}
                      placeholder="External seller payout reference"
                      className="h-10 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm"
                    />
                    <Button size="sm" disabled={busy === "seller-payout:" + settlement.id} onClick={() => void markSellerSettlementPaid(settlement)}>
                      {busy === "seller-payout:" + settlement.id ? "Recording…" : "Confirm seller paid"}
                    </Button>
                  </div>
                ) : settlement.payout_reference ? (
                  <p className="break-all text-xs text-muted-foreground">Payout reference: {settlement.payout_reference}</p>
                ) : null}
              </article>
            ))}
            {!sellerSettlements.length && <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">No verified seller settlements yet.</p>}
          </section>
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        Commission is recorded only after delivery is confirmed, and is deducted
        from the seller's proceeds rather than added to the buyer's price.
      </p>
    </section>
  );
}
