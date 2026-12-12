import { createServerFn } from "@tanstack/react-start";
import {
  cryptoProofSchema,
  leadSchema,
  marketplaceOrderSchema,
  paymentCreateSchema,
  paymentProofSchema,
} from "./schemas";
import type { PaymentMethod, PaymentStatus } from "./payments";
import { getAdmin, ipHash, publicClient } from "./public.server";

type Result<T = object> =
  | ({ ok: true } & T)
  | {
      ok: false;
      error: "rate_limited" | "server" | "not_found" | "invalid_state" | "crypto_disabled";
    };
type RpcResult = Result<{
  reference: string;
  amountUsd: number;
  plan?: string;
  status?: PaymentStatus;
  method?: PaymentMethod;
}>;

export const getPublicConfig = createServerFn({ method: "GET" }).handler(async () => {
  const defaults = {
    plans: [
      { slug: "starter", price: 25, billing: "one_time" },
      { slug: "professional", price: 50, billing: "one_time" },
      { slug: "monthly", price: 100, billing: "monthly" },
    ],
    momo: {
      number: null as string | null,
      accountName: null as string | null,
      rate: null as number | null,
    },
    crypto: { enabled: false, wallet: null as string | null, asset: "USDT", network: "TRC20" },
  };
  try {
    const db = publicClient();
    const [plans, settings] = await Promise.all([
      db
        .from("pricing_plans")
        .select("slug, price_usd, billing, sort_order")
        .eq("active", true)
        .order("sort_order"),
      db
        .from("site_settings")
        .select(
          "momo_number, momo_account_name, usd_to_rwf_rate, crypto_enabled, crypto_wallet_address, crypto_asset, crypto_network",
        )
        .eq("id", 1)
        .maybeSingle(),
    ]);
    const wallet = settings.data?.crypto_wallet_address ?? "";
    const cryptoOn = !!settings.data?.crypto_enabled && /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(wallet);
    return {
      plans: plans.data?.length
        ? plans.data.map((p) => ({ slug: p.slug, price: Number(p.price_usd), billing: p.billing }))
        : defaults.plans,
      momo: {
        number: settings.data?.momo_number ?? null,
        accountName: settings.data?.momo_account_name ?? null,
        rate: settings.data?.usd_to_rwf_rate != null ? Number(settings.data.usd_to_rwf_rate) : null,
      },
      crypto: {
        enabled: cryptoOn,
        wallet: cryptoOn ? wallet : null,
        asset: settings.data?.crypto_asset ?? "USDT",
        network: settings.data?.crypto_network ?? "TRC20",
      },
    };
  } catch (error) {
    console.error(
      "Public configuration unavailable; using safe display defaults.",
      error instanceof Error ? error.message : "unknown error",
    );
    return defaults;
  }
});

export const submitLead = createServerFn({ method: "POST" })
  .validator((d: unknown) => leadSchema.parse(d))
  .handler(async ({ data }): Promise<Result> => {
    const { website: _hp, ...payload } = data;
    try {
      const db = await getAdmin();
      const { data: result, error } = await db.rpc("submit_lead", {
        p_payload: payload,
        p_ip_hash: await ipHash(),
      });
      if (error) {
        console.error("lead submission failed", error.message);
        return { ok: false, error: "server" };
      }
      return result as Result;
    } catch (error) {
      console.error(
        "lead submission unavailable",
        error instanceof Error ? error.message : "unknown error",
      );
      return { ok: false, error: "server" };
    }
  });

export const createPaymentRequest = createServerFn({ method: "POST" })
  .validator((d: unknown) => paymentCreateSchema.parse(d))
  .handler(async ({ data }): Promise<Result<{ reference: string; amountUsd: number }>> => {
    const { website: _hp, ...payload } = data;
    try {
      const db = await getAdmin();
      const { data: result, error } = await db.rpc("create_payment_request", {
        p_payload: payload,
        p_ip_hash: await ipHash(),
      });
      if (error) {
        console.error("payment request creation failed", error.message);
        return { ok: false, error: "server" };
      }
      return result as Result<{ reference: string; amountUsd: number }>;
    } catch (error) {
      console.error(
        "payment request unavailable",
        error instanceof Error ? error.message : "unknown error",
      );
      return { ok: false, error: "server" };
    }
  });

export const lookupPayment = createServerFn({ method: "POST" })
  .validator((d: unknown) => paymentProofSchema.pick({ reference: true, email: true }).parse(d))
  .handler(
    async ({
      data,
    }): Promise<
      Result<{
        reference: string;
        plan: string;
        amountUsd: number;
        status: PaymentStatus;
        method: PaymentMethod;
      }>
    > => {
      const db = await getAdmin();
      const { data: result, error } = await db.rpc("lookup_payment", {
        p_reference: data.reference,
        p_email: data.email.toLowerCase(),
      });
      if (error) return { ok: false, error: "server" };
      return result as Result<{
        reference: string;
        plan: string;
        amountUsd: number;
        status: PaymentStatus;
        method: PaymentMethod;
      }>;
    },
  );

export const submitPaymentProof = createServerFn({ method: "POST" })
  .validator((d: unknown) => paymentProofSchema.parse(d))
  .handler(async ({ data }): Promise<Result> => {
    const db = await getAdmin();
    const { data: result, error } = await db.rpc("submit_payment_proof", {
      p_reference: data.reference,
      p_email: data.email.toLowerCase(),
      p_payer_number: data.payerMomoNumber,
      p_transaction_id: data.transactionId,
    });
    if (error) return { ok: false, error: "server" };
    return result as Result;
  });

export const submitCryptoProof = createServerFn({ method: "POST" })
  .validator((d: unknown) => cryptoProofSchema.parse(d))
  .handler(async ({ data }): Promise<Result> => {
    const db = await getAdmin();
    const { data: result, error } = await db.rpc("submit_crypto_proof", {
      p_reference: data.reference,
      p_email: data.email.toLowerCase(),
      p_tx_hash: data.txHash,
    });
    if (error) return { ok: false, error: "server" };
    return result as Result;
  });

export const lookupMarketplaceQuote = createServerFn({ method: "POST" })
  .validator((d: unknown) => {
    const value = d as { orderNumber?: string; customerEmail?: string };
    if (
      !value ||
      typeof value.orderNumber !== "string" ||
      value.orderNumber.length > 40 ||
      typeof value.customerEmail !== "string" ||
      value.customerEmail.length > 254
    ) {
      throw new Error("Invalid quotation lookup details.");
    }
    return {
      orderNumber: value.orderNumber.trim(),
      customerEmail: value.customerEmail.trim().toLowerCase(),
    };
  })
  .handler(async ({ data }) => {
    const db = publicClient();
    const { data: result, error } = await db.rpc("lookup_marketplace_order_quote", {
      p_order_number: data.orderNumber,
      p_customer_email: data.customerEmail,
    });
    if (error) {
      console.error("marketplace quotation lookup failed", error.message);
      return { ok: false as const, error: "server" as const };
    }
    return result as {
      ok: boolean;
      error?: string;
      order_number?: string;
      service?: string;
      quantity?: number;
      unit_price?: number | null;
      total_amount?: number | null;
      currency?: string;
      quote_status?: string;
      quoted_at?: string | null;
      quote_expires_at?: string | null;
      quote_note?: string | null;
    };
  });

export const respondToMarketplaceQuote = createServerFn({ method: "POST" })
  .validator((d: unknown) => {
    const value = d as { orderNumber?: string; customerEmail?: string; decision?: string };
    if (
      !value ||
      typeof value.orderNumber !== "string" ||
      value.orderNumber.length > 40 ||
      typeof value.customerEmail !== "string" ||
      value.customerEmail.length > 254 ||
      (value.decision !== "accepted" && value.decision !== "rejected")
    ) {
      throw new Error("Invalid quotation response.");
    }
    return {
      orderNumber: value.orderNumber.trim(),
      customerEmail: value.customerEmail.trim().toLowerCase(),
      decision: value.decision,
    };
  })
  .handler(async ({ data }) => {
    const db = publicClient();
    const { data: result, error } = await db.rpc("respond_to_marketplace_order_quote", {
      p_order_number: data.orderNumber,
      p_customer_email: data.customerEmail,
      p_decision: data.decision,
    });
    if (error) {
      console.error("marketplace quotation response failed", error.message);
      return { ok: false as const, error: "server" as const };
    }
    return result as { ok: boolean; error?: string; quote_status?: string };
  });

export const submitMarketplaceOrder = createServerFn({ method: "POST" })
  .validator((d: unknown) => marketplaceOrderSchema.parse(d))
  .handler(async ({ data }): Promise<Result<{ orderNumber: string }>> => {
    try {
      // Use the publishable client so the RPC runs with the public caller's
      // identity, not the service-role key. The SECURITY DEFINER function
      // enforces validation and rate limits inside Postgres.
      const db = publicClient();
      const { data: result, error } = await db.rpc("submit_marketplace_order_request", {
        p_customer_name: data.customerName,
        p_customer_email: data.customerEmail.toLowerCase(),
        p_customer_phone: data.customerPhone ?? null,
        p_service: data.service,
        p_description: data.description,
        p_consent: data.consent,
        p_payment_method: data.preferredPaymentMethod,
        p_quantity: data.quantity,
      });
      if (error) {
        console.error("marketplace order request failed", error.message);
        return { ok: false, error: "server" };
      }
      const row = Array.isArray(result) ? result[0] : result;
      if (!row?.order_number) return { ok: false, error: "server" };
      return { ok: true, orderNumber: row.order_number };
    } catch (error) {
      console.error(
        "marketplace order request unavailable",
        error instanceof Error ? error.message : "unknown error",
      );
      return { ok: false, error: "server" };
    }
  });
