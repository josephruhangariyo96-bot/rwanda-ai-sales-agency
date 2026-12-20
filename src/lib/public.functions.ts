import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import {
  cryptoProofSchema,
  leadSchema,
  marketplaceOrderSchema,
  marketplaceQuoteLookupSchema,
  marketplaceQuoteResponseSchema,
  paymentCreateSchema,
  paymentProofSchema,
  jobsEmployerRegistrationSchema,
  jobsEmployerLookupSchema,
  jobsEmployerDetailsSchema,
} from "./schemas";
import type { PaymentMethod, PaymentStatus } from "./payments";
import { getAdmin, ipHash, publicClient } from "./public.server";
import { toMarketplaceOrderRpcParams } from "./marketplace-services";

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
        p_ip_hash: await ipHash(getRequest()),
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
        p_ip_hash: await ipHash(getRequest()),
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

// prettier-ignore
export const createJobsEmployerRegistration = createServerFn({ method: "POST" })
  .validator((d: unknown) => jobsEmployerRegistrationSchema.parse(d))
  .handler(async ({ data }) => {
    try {
      const db = await getAdmin();
      const { data: result, error } = await db.rpc("create_jobs_employer_registration", {
        p_payload: {
          employer_name: data.employerName,
          employer_email: data.employerEmail.toLowerCase(),
          employer_phone: data.employerPhone ?? null,
          company_name: data.companyName ?? null,
          candidate_name: data.candidateName,
          candidate_email: data.candidateEmail.toLowerCase(),
          candidate_phone: data.candidatePhone ?? null,
          method: data.method,
          consent: true,
          website: data.website ?? "",
        },
        p_ip_hash: await ipHash(getRequest()),
      });
      if (error) {
        console.error("Jobs & Careers employer registration failed", error.message);
        return { ok: false as const, error: "server" as const };
      }
      return result as { ok: boolean; error?: string; reference?: string; amountUsd?: number; method?: PaymentMethod };
    } catch (error) {
      console.error("Jobs & Careers employer registration unavailable", error instanceof Error ? error.message : "unknown error");
      return { ok: false as const, error: "server" as const };
    }
  });

// prettier-ignore
export const lookupJobsEmployerRegistration = createServerFn({ method: "POST" })
  .validator((d: unknown) => jobsEmployerLookupSchema.parse(d))
  .handler(async ({ data }) => {
    const db = await getAdmin();
    const { data: result, error } = await db.rpc("lookup_jobs_employer_registration", {
      p_reference: data.reference,
      p_email: data.email.toLowerCase(),
      p_ip_hash: await ipHash(getRequest()),
    });
    if (error) return { ok: false as const, error: "server" as const };
    return result as {
      ok: boolean;
      error?: string;
      reference?: string;
      payment_status?: PaymentStatus;
      registration_status?: string;
      amount_usd?: number;
      method?: PaymentMethod;
      candidate_name?: string;
      candidate_email?: string;
      job_submitted_at?: string | null;
    };
  });

// prettier-ignore
export const submitJobsEmployerJobDetails = createServerFn({ method: "POST" })
  .validator((d: unknown) => jobsEmployerDetailsSchema.parse(d))
  .handler(async ({ data }) => {
    const db = await getAdmin();
    const { data: result, error } = await db.rpc("submit_jobs_employer_job_details", {
      p_reference: data.reference,
      p_email: data.email.toLowerCase(),
      p_ip_hash: await ipHash(getRequest()),
      p_payload: {
        job_title: data.jobTitle,
        job_location: data.jobLocation,
        employment_type: data.employmentType,
        job_description: data.jobDescription,
        job_requirements: data.jobRequirements,
        salary_range: data.salaryRange ?? null,
        application_deadline: data.applicationDeadline ?? null,
        application_instructions: data.applicationInstructions ?? null,
      },
    });
    if (error) {
      console.error("Jobs & Careers job details submission failed", error.message);
      return { ok: false as const, error: "server" as const };
    }
    return result as { ok: boolean; error?: string; status?: string };
  });

export const lookupMarketplaceQuote = createServerFn({ method: "POST" })
  .validator((d: unknown) => marketplaceQuoteLookupSchema.parse(d))
  .handler(async ({ data }) => {
    const db = await getAdmin();
    const { data: result, error } = await db.rpc("lookup_marketplace_order_quote", {
      p_order_number: data.orderNumber,
      p_customer_email: data.customerEmail,
      p_ip_hash: await ipHash(getRequest()),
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
  .validator((d: unknown) => marketplaceQuoteResponseSchema.parse(d))
  .handler(async ({ data }) => {
    const db = await getAdmin();
    const { data: result, error } = await db.rpc("respond_to_marketplace_order_quote", {
      p_order_number: data.orderNumber,
      p_customer_email: data.customerEmail,
      p_decision: data.decision,
      p_ip_hash: await ipHash(getRequest()),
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
      const { data: result, error } = await db.rpc(
        "submit_marketplace_order_request",
        toMarketplaceOrderRpcParams(data),
      );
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
