import { createServerFn } from "@tanstack/react-start";
import { cryptoProofSchema, leadSchema, paymentCreateSchema, paymentProofSchema } from "./schemas";
import { canPayerSubmitProof, cryptoAvailable, makeReference, type PaymentMethod, type PaymentStatus } from "./payments";
import { getAdmin, ipHash, isRateLimited, publicClient } from "./public.server";

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: "rate_limited" | "server" | "not_found" | "invalid_state" | "crypto_disabled" };

export const getPublicConfig = createServerFn({ method: "GET" }).handler(async () => {
  // Keep public pages usable even before the owner connects the production database.
  // Writes and admin actions still fail closed until the required server credentials exist.
  const defaults = {
    plans: [
      { slug: "starter", price: 25, billing: "one_time" },
      { slug: "professional", price: 50, billing: "one_time" },
      { slug: "monthly", price: 100, billing: "monthly" },
    ],
    momo: { number: null as string | null, accountName: null as string | null, rate: null as number | null },
    crypto: { enabled: false, wallet: null as string | null, asset: "USDT", network: "TRC20" },
  };
  try {
    const db = publicClient();
    const [plans, settings] = await Promise.all([
      db.from("pricing_plans").select("slug, price_usd, billing, sort_order").eq("active", true).order("sort_order"),
      db.from("site_settings").select("momo_number, momo_account_name, usd_to_rwf_rate, crypto_enabled, crypto_wallet_address, crypto_asset, crypto_network").eq("id", 1).maybeSingle(),
    ]);
    const cryptoOn = cryptoAvailable(!!settings.data?.crypto_enabled, settings.data?.crypto_wallet_address);
    if (plans.error) console.error("plans", plans.error.message);
    return {
      plans: plans.data?.length ? plans.data.map((p) => ({ slug: p.slug, price: Number(p.price_usd), billing: p.billing })) : defaults.plans,
      momo: {
        number: settings.data?.momo_number ?? null,
        accountName: settings.data?.momo_account_name ?? null,
        rate: settings.data?.usd_to_rwf_rate != null ? Number(settings.data.usd_to_rwf_rate) : null,
      },
      crypto: {
        enabled: cryptoOn,
        wallet: cryptoOn ? settings.data?.crypto_wallet_address ?? null : null,
        asset: settings.data?.crypto_asset ?? "USDT",
        network: settings.data?.crypto_network ?? "TRC20",
      },
    };
  } catch (error) {
    console.error("Public configuration unavailable; using safe display defaults.", error instanceof Error ? error.message : "unknown error");
    return defaults;
  }
});

export const submitLead = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => leadSchema.parse(d))
  .handler(async ({ data }): Promise<Result> => {
    const hash = await ipHash();
    if (await isRateLimited("leads", hash)) return { ok: false, error: "rate_limited" };
    const admin = await getAdmin();
    const { website: _hp, ...row } = data;
    const { error } = await admin.from("leads").insert({
      kind: row.kind, name: row.name, email: row.email, message: row.message, language: row.language, consent: row.consent,
      phone: row.phone ?? null, company: row.company ?? null, country: row.country ?? null, service: row.service ?? null,
      budget: row.budget ?? null, timeline: row.timeline ?? null, ip_hash: hash,
    });
    if (error) {
      console.error("lead insert", error.message);
      return { ok: false, error: "server" };
    }
    return { ok: true };
  });

export const createPaymentRequest = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => paymentCreateSchema.parse(d))
  .handler(async ({ data }): Promise<Result<{ reference: string; amountUsd: number }>> => {
    const hash = await ipHash();
    if (await isRateLimited("payment_requests", hash)) return { ok: false, error: "rate_limited" };
    const admin = await getAdmin();
    const { data: plan, error: pErr } = await admin.from("pricing_plans").select("price_usd").eq("slug", data.plan).eq("active", true).maybeSingle();
    if (pErr || !plan) return { ok: false, error: "not_found" };
    let cryptoNetwork: string | null = null;
    if (data.method === "crypto") {
      const { data: st } = await admin.from("site_settings").select("crypto_enabled, crypto_wallet_address, crypto_network").eq("id", 1).maybeSingle();
      if (!st || !cryptoAvailable(st.crypto_enabled, st.crypto_wallet_address)) return { ok: false, error: "crypto_disabled" };
      cryptoNetwork = st.crypto_network;
    }
    for (let attempt = 0; attempt < 3; attempt++) {
      const reference = makeReference(crypto.getRandomValues(new Uint8Array(6)));
      const { error } = await admin.from("payment_requests").insert({
        reference, name: data.name, email: data.email.toLowerCase(), phone: data.phone ?? null,
        plan: data.plan, amount_usd: plan.price_usd, ip_hash: hash, method: data.method, crypto_network: cryptoNetwork,
      });
      if (!error) return { ok: true, reference, amountUsd: Number(plan.price_usd) };
      if (error.code !== "23505") {
        console.error("payment insert", error.message);
        return { ok: false, error: "server" };
      }
    }
    return { ok: false, error: "server" };
  });

export const lookupPayment = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => paymentProofSchema.pick({ reference: true, email: true }).parse(d))
  .handler(async ({ data }): Promise<Result<{ reference: string; plan: string; amountUsd: number; status: PaymentStatus; method: PaymentMethod }>> => {
    const admin = await getAdmin();
    const { data: row } = await admin.from("payment_requests").select("reference, plan, amount_usd, status, method").eq("reference", data.reference).eq("email", data.email.toLowerCase()).maybeSingle();
    if (!row) return { ok: false, error: "not_found" };
    return { ok: true, reference: row.reference, plan: row.plan, amountUsd: Number(row.amount_usd), status: row.status, method: row.method as PaymentMethod };
  });

export const submitPaymentProof = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => paymentProofSchema.parse(d))
  .handler(async ({ data }): Promise<Result> => {
    const admin = await getAdmin();
    const { data: row } = await admin.from("payment_requests").select("id, status").eq("reference", data.reference).eq("email", data.email.toLowerCase()).eq("method", "momo").maybeSingle();
    if (!row) return { ok: false, error: "not_found" };
    if (!canPayerSubmitProof(row.status)) return { ok: false, error: "invalid_state" };
    const { error } = await admin.from("payment_requests").update({
      payer_momo_number: data.payerMomoNumber, momo_transaction_id: data.transactionId,
      status: "submitted", updated_at: new Date().toISOString(),
    }).eq("id", row.id);
    if (error) return { ok: false, error: "server" };
    return { ok: true };
  });

export const submitCryptoProof = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => cryptoProofSchema.parse(d))
  .handler(async ({ data }): Promise<Result> => {
    const hash = await ipHash();
    if (await isRateLimited("payment_requests", hash)) return { ok: false, error: "rate_limited" };
    const admin = await getAdmin();
    const { data: row } = await admin.from("payment_requests").select("id, status").eq("reference", data.reference).eq("email", data.email.toLowerCase()).eq("method", "crypto").maybeSingle();
    if (!row) return { ok: false, error: "not_found" };
    if (!canPayerSubmitProof(row.status)) return { ok: false, error: "invalid_state" };
    const { data: duplicate } = await admin.from("payment_requests").select("id").eq("crypto_tx_hash", data.txHash).neq("id", row.id).maybeSingle();
    if (duplicate) return { ok: false, error: "invalid_state" };
    const { error } = await admin.from("payment_requests").update({
      crypto_tx_hash: data.txHash, status: "submitted", updated_at: new Date().toISOString(),
    }).eq("id", row.id);
    if (error) return { ok: false, error: "server" };
    return { ok: true };
  });