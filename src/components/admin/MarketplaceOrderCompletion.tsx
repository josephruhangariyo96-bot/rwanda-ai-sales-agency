import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

type Payment = {
  id: string;
  order_id: string;
  status: string;
};

type Order = {
  id: string;
  status: string;
};

type Props = {
  payment: Payment;
  order: Order | undefined;
  onCompleted: () => Promise<void>;
};

const db = supabase as unknown as SupabaseClient;

export function MarketplaceOrderCompletion({ payment, order, onCompleted }: Props) {
  const [busy, setBusy] = useState(false);

  if (
    payment.status !== "verified" ||
    !order ||
    (order.status !== "confirmed" && order.status !== "in_progress")
  ) {
    return null;
  }

  const completeOrder = async () => {
    const confirmed = window.confirm(
      "Confirm the service or product has been delivered and accepted before completing this order?",
    );
    if (!confirmed) return;

    setBusy(true);
    try {
      const { data, error } = await db.rpc("admin_complete_marketplace_order", {
        p_order_id: payment.order_id,
      } as never);
      if (error) throw error;

      const result = data as unknown as { ok?: boolean };
      if (!result?.ok) throw new Error("Order completion failed.");

      toast.success("Order completed; 20% commission allocated from seller proceeds.");
      await onCompleted();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not complete the order.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button
      className="mt-3"
      size="sm"
      disabled={busy}
      onClick={() => void completeOrder()}
    >
      {busy ? "Completing…" : "Confirm fulfillment & complete order"}
    </Button>
  );
}
