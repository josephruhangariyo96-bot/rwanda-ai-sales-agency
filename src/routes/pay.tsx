import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, CheckCircle2, ClipboardCheck, Smartphone } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/site/PageHeader";
import { CurrencyConverter } from "@/components/payment/CurrencyConverter";
import { WhatsAppIcon } from "@/components/site/WhatsAppIcon";
import { useI18n } from "@/lib/i18n";
import { PLAN_KEYS, type PlanKey } from "@/lib/i18n-dict";

type PaymentPlanKey =
  | PlanKey
  | "mining_starter"
  | "mining_professional"
  | "mining_monthly";
const PAYMENT_PLAN_KEYS: readonly PaymentPlanKey[] = [
  ...PLAN_KEYS,
  "mining_starter",
  "mining_professional",
  "mining_monthly",
];
const MINING_PLAN_LABELS: Record<
  "mining_starter" | "mining_professional" | "mining_monthly",
  string
> = {
  mining_starter: "Mining Starter · 30 days",
  mining_professional: "Mining Professional · 90 days",
  mining_monthly: "Mining Monthly · 30 days",
};
import {
  createPaymentRequest,
  lookupPayment,
  submitPaymentProof,
  submitCryptoProof,
} from "@/lib/public.functions";
import { canPayerSubmitProof, type PaymentStatus } from "@/lib/payments";
import { cryptoProofSchema, paymentCreateSchema, paymentProofSchema } from "@/lib/schemas";
import { publicConfigQuery } from "@/lib/queries";
import { whatsappLink } from "@/lib/contact";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/pay")({
  validateSearch: (s: Record<string, unknown>): { plan?: PaymentPlanKey } =>
    typeof s["plan"] === "string" && PAYMENT_PLAN_KEYS.includes(s["plan"] as PaymentPlanKey)
      ? { plan: s["plan"] as PaymentPlanKey }
      : {},
  head: () =>
    pageHead(
      "Pay with MTN MoMo",
      "Securely submit your MTN Mobile Money payment details for manual verification by Rwanda AI Sales Agency.",
      { path: "/pay", noindex: true },
    ),
  loader: ({ context }) => context.queryClient.ensureQueryData(publicConfigQuery),
  component: PayPage,
});

type PaymentView = {
  reference: string;
  email: string;
  plan: PaymentPlanKey;
  amountUsd: number;
  status: PaymentStatus;
  method: "momo" | "crypto";
};
const fieldCls = "flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm";

function PayPage() {
  const { t } = useI18n();
  const search = Route.useSearch();
  const { data: config } = useSuspenseQuery(publicConfigQuery);
  const createRequest = useServerFn(createPaymentRequest);
  const findPayment = useServerFn(lookupPayment);
  const sendProof = useServerFn(submitPaymentProof);
  const sendCryptoProof = useServerFn(submitCryptoProof);
  const [view, setView] = useState<PaymentView | null>(null);
  const [busy, setBusy] = useState<"create" | "lookup" | "proof" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);

  const onCreate = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    const form = e.currentTarget;
    const raw = Object.fromEntries(new FormData(form).entries()) as Record<string, string>;
    const input = { ...raw, consent };
    const parsed = paymentCreateSchema.safeParse(input);
    if (!parsed.success) {
      setError(t.pay.invalid);
      return;
    }
    setBusy("create");
    try {
      const res = await createRequest({ data: input });
      if (!res.ok) {
        setError(res.error === "rate_limited" ? t.form.rateLimited : t.pay.genericError);
        return;
      }
      setView({
        reference: res.reference,
        email: parsed.data.email.toLowerCase(),
        plan: parsed.data.plan,
        amountUsd: res.amountUsd,
        status: "awaiting_payment",
        method: parsed.data.method,
      });
      setConsent(false);
    } catch {
      setError(t.pay.genericError);
    } finally {
      setBusy(null);
    }
  };

  const onLookup = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    const raw = Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<
      string,
      string
    >;
    const parsed = paymentProofSchema.pick({ reference: true, email: true }).safeParse(raw);
    if (!parsed.success) {
      setError(t.pay.invalid);
      return;
    }
    setBusy("lookup");
    try {
      const res = await findPayment({ data: parsed.data });
      if (!res.ok) {
        setError(res.error === "not_found" ? t.pay.notFound : t.pay.genericError);
        return;
      }
      setView({ ...res, email: parsed.data.email.toLowerCase(), plan: res.plan as PaymentPlanKey });
    } catch {
      setError(t.pay.genericError);
    } finally {
      setBusy(null);
    }
  };

  const onProof = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!view) return;
    setError(null);
    const raw = Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<
      string,
      string
    >;
    const parsed =
      view.method === "crypto"
        ? cryptoProofSchema.safeParse({ ...raw, reference: view.reference, email: view.email })
        : paymentProofSchema.safeParse({ ...raw, reference: view.reference, email: view.email });
    if (!parsed.success) {
      setError(t.pay.invalidProof);
      return;
    }
    setBusy("proof");
    try {
      const res =
        view.method === "crypto"
          ? await sendCryptoProof({
              data: parsed.data as { reference: string; email: string; txHash: string },
            })
          : await sendProof({
              data: parsed.data as {
                reference: string;
                email: string;
                payerMomoNumber: string;
                transactionId: string;
              },
            });
      if (!res.ok) {
        setError(
          res.error === "not_found"
            ? t.pay.notFound
            : res.error === "invalid_state"
              ? t.pay.invalidState
              : t.pay.genericError,
        );
        return;
      }
      setView({ ...view, status: "submitted" });
    } catch {
      setError(t.pay.genericError);
    } finally {
      setBusy(null);
    }
  };

  const statusText = view ? t.pay.status[view.status] : "";
  const rwf =
    view && config.momo.rate
      ? Math.round(view.amountUsd * config.momo.rate).toLocaleString()
      : null;

  return (
    <>
      <PageHeader title={t.pay.title} subtitle={t.pay.subtitle} />
      <div className="mx-auto max-w-4xl px-4 py-10 sm:py-12">
        <div className="mb-6 flex gap-3 rounded-2xl border border-warning/40 bg-warning/10 p-4 text-sm">
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-warning" />
          <p>{t.pay.notLive}</p>
        </div>
        {error && (
          <p
            role="alert"
            className="mb-6 rounded-lg bg-destructive/15 p-3 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        <div className="mb-6">
          <CurrencyConverter />
        </div>

        {!view ? (
          <div className="grid gap-6 lg:grid-cols-2">
            <form
              onSubmit={onCreate}
              noValidate
              className="space-y-4 rounded-2xl border border-border bg-card p-5 sm:p-6"
            >
              <h2 className="text-xl font-semibold">{t.pay.create}</h2>
              <div className="space-y-1.5">
                <Label htmlFor="pay-name">{t.form.name}</Label>
                <Input id="pay-name" name="name" autoComplete="name" maxLength={100} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pay-email">{t.form.email}</Label>
                <Input
                  id="pay-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  maxLength={255}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pay-phone">{t.form.phone}</Label>
                <Input id="pay-phone" name="phone" type="tel" autoComplete="tel" maxLength={40} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pay-method">Payment method</Label>
                <select id="pay-method" name="method" className={fieldCls} defaultValue="momo">
                  <option value="momo">MTN Mobile Money</option>
                  {config.crypto.enabled && <option value="crypto">USDT · TRON (TRC20)</option>}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pay-plan">{t.pay.plan}</Label>
                <select
                  id="pay-plan"
                  name="plan"
                  className={fieldCls}
                  defaultValue={search.plan ?? "starter"}
                >
                  {PLAN_KEYS.map((key) => (
                    <option key={key} value={key}>
                      {t.pricing.plans[key].name}
                    </option>
                  ))}
                  <optgroup label="Crypto Harvest Hub memberships">
                    {(["mining_starter", "mining_professional", "mining_monthly"] as const).map(
                      (key) => (
                        <option key={key} value={key}>
                          {MINING_PLAN_LABELS[key]}
                        </option>
                      ),
                    )}
                  </optgroup>
                </select>
              </div>
              <div aria-hidden="true" className="absolute -left-[9999px] size-0 overflow-hidden">
                <label>
                  Website
                  <input name="website" tabIndex={-1} autoComplete="off" />
                </label>
              </div>
              <div className="flex items-start gap-3">
                <Checkbox
                  id="pay-consent"
                  aria-label={t.form.consent}
                  checked={consent}
                  onCheckedChange={(v) => setConsent(v === true)}
                  className="mt-0.5"
                />
                <Label
                  htmlFor="pay-consent"
                  className="text-sm font-normal leading-snug text-muted-foreground"
                >
                  {t.form.consent} {t.form.consentLink}.
                </Label>
              </div>
              <Button type="submit" disabled={busy !== null} className="w-full">
                {busy === "create" ? t.pay.creating : t.pay.create}
              </Button>
            </form>

            <form
              onSubmit={onLookup}
              noValidate
              className="h-fit space-y-4 rounded-2xl border border-border bg-card p-5 sm:p-6"
            >
                <h2 className="text-xl font-semibold">{t.pay.lookupTitle}</h2>
                <p className="text-sm text-muted-foreground">{t.pay.lookupHint}</p>
                <div className="space-y-1.5">
                  <Label htmlFor="lookup-reference">{t.pay.reference}</Label>
                  <Input
                    id="lookup-reference"
                    name="reference"
                    placeholder="RAS-XXXXXX"
                    autoCapitalize="characters"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="lookup-email">{t.form.email}</Label>
                  <Input id="lookup-email" name="email" type="email" autoComplete="email" required />
                </div>
                <Button type="submit" variant="outline" disabled={busy !== null} className="w-full">
                  {busy === "lookup" ? t.form.sending : t.pay.find}
                </Button>
            </form>
          </div>
        ) : (
          <div className="space-y-6">
            <section className="rounded-2xl border border-primary/40 bg-card p-5 sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-semibold">{t.pay.instructionsTitle}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {PLAN_KEYS.includes(view.plan as PlanKey)
                      ? t.pricing.plans[view.plan as PlanKey].name
                      : MINING_PLAN_LABELS[view.plan as keyof typeof MINING_PLAN_LABELS]}
                  </p>
                </div>
                <span className="rounded-full border border-warning/40 bg-warning/10 px-3 py-1 text-xs font-semibold text-warning">
                  {statusText}
                </span>
              </div>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl bg-background p-4">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    {t.pay.reference}
                  </p>
                  <p className="mt-1 break-all font-mono text-xl font-bold text-primary">
                    {view.reference}
                  </p>
                </div>
                <div className="rounded-xl bg-background p-4">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    {t.pay.amount}
                  </p>
                  <p className="mt-1 text-xl font-bold">
                    ${view.amountUsd}
                    {view.plan === "monthly" || view.plan === "mining_monthly"
                      ? ` ${t.pricing.perMonth}`
                      : ""}
                  </p>
                  {rwf && (
                    <p className="mt-1 text-sm text-muted-foreground">
                      {t.pay.rwfApprox} {rwf} RWF
                    </p>
                  )}
                </div>
              </div>
              <ol className="mt-6 space-y-3">
                {t.pay.steps.map((step, i) => (
                  <li key={step} className="flex gap-3 text-sm">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
              {view.method === "crypto" ? (
                <div className="mt-6 rounded-xl border border-primary/40 bg-primary/10 p-4">
                  <h3 className="font-semibold">Pay with {config.crypto.asset} on TRON (TRC20)</h3>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Send only USDT using the TRC20 network. Other networks may permanently lose your
                    funds.
                  </p>
                  <p className="mt-3 break-all rounded-lg bg-background p-3 font-mono text-sm font-bold">
                    {config.crypto.wallet || "Crypto wallet is not configured. Contact the agency."}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    className="mt-2"
                    onClick={() =>
                      config.crypto.wallet && navigator.clipboard.writeText(config.crypto.wallet)
                    }
                  >
                    Copy wallet address
                  </Button>
                </div>
              ) : (
                <div className="mt-6 rounded-xl border border-primary/40 bg-primary/10 p-4">
                  <div className="flex items-center gap-2">
                    <Smartphone className="size-5 text-primary" />
                    <h3 className="font-semibold">MTN MoMo · {t.pay.sendTo}</h3>
                  </div>
                  {config.momo.number ? (
                    <>
                      <p className="mt-2 font-mono text-2xl font-bold">{config.momo.number}</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {t.pay.accountName}: {config.momo.accountName}
                      </p>
                    </>
                  ) : (
                    <p className="mt-2 text-sm">{t.pay.noMomo}</p>
                  )}
                </div>
              )}
              <p className="mt-4 text-sm text-muted-foreground">{t.pay.proofHint}</p>
            </section>

            {view.status === "submitted" && (
              <div role="status" className="rounded-2xl border border-success/40 bg-success/10 p-5">
                <CheckCircle2 className="size-7 text-success" />
                <h2 className="mt-2 text-xl font-semibold">{t.pay.submittedTitle}</h2>
                <p className="mt-2 text-sm text-muted-foreground">{t.pay.submittedBody}</p>
              </div>
            )}
            {view.status === "verified" && (
              <div role="status" className="rounded-2xl border border-success/40 bg-success/10 p-5">
                <ClipboardCheck className="size-7 text-success" />
                <h2 className="mt-2 text-xl font-semibold">{t.pay.status.verified}</h2>
                <p className="mt-2 text-sm text-muted-foreground">{t.pay.verifiedBody}</p>
              </div>
            )}

            {canPayerSubmitProof(view.status) && (
              <form
                onSubmit={onProof}
                noValidate
                className="space-y-4 rounded-2xl border border-border bg-card p-5 sm:p-6"
              >
                <h2 className="text-xl font-semibold">{t.pay.submitProof}</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  {view.method === "crypto" ? (
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="crypto-hash">
                        USDT transaction hash (64 hexadecimal characters)
                      </Label>
                      <Input
                        id="crypto-hash"
                        name="txHash"
                        maxLength={66}
                        placeholder="Paste TRON transaction hash"
                        required
                      />
                    </div>
                  ) : (
                    <>
                      <div className="space-y-1.5">
                        <Label htmlFor="payer-number">{t.pay.payerNumber}</Label>
                        <Input
                          id="payer-number"
                          name="payerMomoNumber"
                          type="tel"
                          placeholder="+250…"
                          required
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="transaction-id">{t.pay.txn}</Label>
                        <Input id="transaction-id" name="transactionId" maxLength={40} required />
                      </div>
                    </>
                  )}
                </div>
                <Button type="submit" disabled={busy !== null}>
                  {busy === "proof" ? t.pay.submitting : t.pay.submitProof}
                </Button>
              </form>
            )}
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button
                asChild
                variant="outline"
                className="bg-whatsapp text-whatsapp-foreground hover:bg-whatsapp/90"
              >
                <a
                  href={whatsappLink(`${t.pay.reference}: ${view.reference}`)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <WhatsAppIcon />
                  {t.pay.proofWhatsapp}
                </a>
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setView(null);
                  setError(null);
                }}
              >
                {t.pay.another}
              </Button>
            </div>
          </div>
        )}
        <p className="mt-8 text-sm text-muted-foreground">{t.pay.international}</p>
      </div>
    </>
  );
}
