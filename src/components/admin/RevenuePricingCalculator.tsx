import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Copy, Calculator, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { generateAdminAi } from "@/lib/admin-ai.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initial = {
  name: "New service or campaign",
  currency: "USD",
  direct: "20",
  labour: "15",
  overhead: "5",
  adSpend: "0",
  contingency: "5",
  paymentFee: "2",
  commission: "0",
  tax: "0",
  targetMargin: "30",
};

export function RevenuePricingCalculator() {
  const [values, setValues] = useState(initial);
  const runAi = useServerFn(generateAdminAi);
  const [aiLanguage, setAiLanguage] = useState<"English" | "French" | "Kinyarwanda">("English");
  const [aiReview, setAiReview] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const update = (key: keyof typeof initial, value: string) =>
    setValues((current) => ({ ...current, [key]: value }));
  const numbers = {
    direct: Number(values.direct),
    labour: Number(values.labour),
    overhead: Number(values.overhead),
    adSpend: Number(values.adSpend),
    contingency: Number(values.contingency),
    paymentFee: Number(values.paymentFee),
    commission: Number(values.commission),
    tax: Number(values.tax),
    targetMargin: Number(values.targetMargin),
  };
  const result = useMemo(() => {
    const entries = Object.values(numbers);
    const valid =
      entries.every((v) => Number.isFinite(v) && v >= 0) &&
      numbers.contingency <= 100 &&
      numbers.paymentFee <= 100 &&
      numbers.commission <= 100 &&
      numbers.tax <= 100 &&
      numbers.targetMargin <= 90;
    const baseCost = numbers.direct + numbers.labour + numbers.overhead + numbers.adSpend;
    const totalCost = baseCost * (1 + numbers.contingency / 100);
    const deductions =
      (numbers.paymentFee + numbers.commission + numbers.tax + numbers.targetMargin) / 100;
    const denominator = 1 - deductions;
    const price = valid && denominator > 0 ? totalCost / denominator : 0;
    const payment = (price * numbers.paymentFee) / 100;
    const commission = (price * numbers.commission) / 100;
    const tax = (price * numbers.tax) / 100;
    const profit = price - totalCost - payment - commission - tax;
    const breakEvenDenominator = 1 - (numbers.paymentFee + numbers.commission + numbers.tax) / 100;
    const breakEven = valid && breakEvenDenominator > 0 ? totalCost / breakEvenDenominator : 0;
    const margin = price > 0 ? (profit / price) * 100 : 0;
    return {
      valid,
      baseCost,
      totalCost,
      price,
      payment,
      commission,
      tax,
      profit,
      margin,
      breakEven,
      denominator,
    };
  }, [
    values.direct,
    values.labour,
    values.overhead,
    values.adSpend,
    values.contingency,
    values.paymentFee,
    values.commission,
    values.tax,
    values.targetMargin,
  ]);
  const money = (n: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: values.currency,
      maximumFractionDigits: 2,
    }).format(Number.isFinite(n) ? n : 0);
  const fields: { key: keyof typeof initial; label: string; hint?: string }[] = [
    {
      key: "direct",
      label: "Direct delivery cost",
      hint: "Tools, materials, contractor or supplier cost.",
    },
    {
      key: "labour",
      label: "Your labour cost",
      hint: "Value your own working time; do not treat it as free.",
    },
    {
      key: "overhead",
      label: "Allocated overhead",
      hint: "Internet, software, administration and operating costs.",
    },
    {
      key: "adSpend",
      label: "Third-party advertising / pass-through cost",
      hint: "Include client ad spend if it is part of the package; itemise it in the quote.",
    },
    { key: "contingency", label: "Contingency (%)" },
    { key: "paymentFee", label: "Payment processing fee (%)" },
    { key: "commission", label: "Sales / referral commission (%)" },
    {
      key: "tax",
      label: "Tax reserve (%)",
      hint: "Enter only a rate confirmed by your accountant or tax authority; default is zero.",
    },
    {
      key: "targetMargin",
      label: "Target net margin (%)",
      hint: "Desired profit as a share of the final selling price, after listed costs and deductions.",
    },
  ];
  const reviewWithAi = async () => {
    if (!result.valid || result.denominator <= 0) {
      toast.error("Correct the pricing inputs before requesting an AI review.");
      return;
    }
    setAiBusy(true);
    setAiReview("");
    try {
      const brief = [
        `Offer: ${values.name}`,
        `Currency: ${values.currency}`,
        `Direct delivery cost: ${numbers.direct}`,
        `Labour cost: ${numbers.labour}`,
        `Allocated overhead: ${numbers.overhead}`,
        `Third-party advertising/pass-through cost: ${numbers.adSpend}`,
        `Contingency: ${numbers.contingency}%`,
        `Payment fee: ${numbers.paymentFee}%`,
        `Sales/referral commission: ${numbers.commission}%`,
        `Tax reserve entered by admin: ${numbers.tax}%`,
        `Target net margin: ${numbers.targetMargin}%`,
        `Calculated break-even quote: ${money(result.breakEven)}`,
        `Calculated target quote: ${money(result.price)}`,
        `Estimated net profit: ${money(result.profit)}`,
        `Estimated net margin: ${result.margin.toFixed(1)}%`,
        "Review the assumptions and arithmetic for commercial risks. Suggest conservative pricing tests, scope controls, and questions to validate with real customers. Do not invent competitor prices, tax rates, demand, conversion rates or guaranteed profits. Flag that tax and legal treatment must be confirmed locally. Keep client ad spend separate and recommend written approval before campaign launch.",
      ].join("\\n");
      const response = await runAi({
        data: {
          activity: "pricing_analysis",
          brief,
          language: aiLanguage,
          tone: "cautious, quantitative and practical",
        },
      });
      if (!response.ok) {
        const messages: Record<string, string> = {
          not_configured: "AI provider is not configured on the server.",
          rate_limited: "Please wait before requesting another AI review.",
          credits: "The AI provider has no available credits.",
          provider_busy: "The AI provider is busy. Try again shortly.",
          provider_timeout: "The AI provider timed out.",
          gemini_access_denied: "Gemini key or access was rejected.",
          openrouter_access_denied: "OpenRouter key or access was rejected.",
        };
        throw new Error(messages[response.error] ?? "AI pricing review could not be completed.");
      }
      setAiReview(response.content);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "AI pricing review failed.");
    } finally {
      setAiBusy(false);
    }
  };
  const quote = [
    `Pricing estimate: ${values.name}`,
    `Currency: ${values.currency}`,
    `Total estimated delivery cost incl. contingency: ${money(result.totalCost)}`,
    `Recommended minimum quote for target margin: ${money(result.price)}`,
    `Break-even quote (before profit): ${money(result.breakEven)}`,
    `Payment fee: ${money(result.payment)} · Commission: ${money(result.commission)} · Tax reserve: ${money(result.tax)}`,
    `Estimated net profit: ${money(result.profit)} (${result.margin.toFixed(1)}% margin)`,
    "Estimate only. Confirm actual costs, tax treatment, third-party fees and customer scope before issuing a binding quote.",
  ].join("\n");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(quote);
      toast.success("Pricing estimate copied.");
    } catch {
      toast.error("Could not copy. Select and copy the estimate manually.");
    }
  };
  return (
    <section className="space-y-6">
      <div className="rounded-2xl border border-primary/30 bg-primary/5 p-5">
        <div className="flex items-center gap-2">
          <Calculator className="size-5 text-primary" />
          <h2 className="text-xl font-semibold">Smart Pricing &amp; Profitability Calculator</h2>
          <Sparkles className="size-4 text-primary" />
        </div>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          A transparent, rules-based pricing assistant for services, ads, software projects and
          marketplace offers. It calculates a quote from the costs and percentages you enter; it
          does not invent market prices or guarantee profit. Use the AI Copilot separately to review
          assumptions and draft a proposal.
        </p>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_0.9fr]">
        <div className="space-y-4 rounded-2xl border bg-card p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="pricing-name">Service, product or campaign</Label>
              <Input
                id="pricing-name"
                value={values.name}
                maxLength={120}
                onChange={(e) => update("name", e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pricing-currency">Currency</Label>
              <select
                id="pricing-currency"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={values.currency}
                onChange={(e) => update("currency", e.target.value)}
              >
                <option value="USD">USD</option>
                <option value="RWF">RWF</option>
              </select>
            </div>
            {fields.map((field) => (
              <div className="space-y-1.5" key={field.key}>
                <Label htmlFor={`pricing-${field.key}`}>{field.label}</Label>
                <Input
                  id={`pricing-${field.key}`}
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={values[field.key]}
                  onChange={(e) => update(field.key, e.target.value)}
                />
                {field.hint && (
                  <p className="text-xs leading-5 text-muted-foreground">{field.hint}</p>
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-4">
          <div className="rounded-2xl border bg-card p-5">
            <p className="text-sm font-medium text-muted-foreground">Recommended quote</p>
            {result.valid && result.denominator > 0 ? (
              <>
                <p className="mt-2 text-3xl font-bold tabular-nums">{money(result.price)}</p>
                <div className="mt-5 space-y-3 text-sm">
                  <div className="flex justify-between gap-3">
                    <span className="text-muted-foreground">Delivery costs incl. contingency</span>
                    <strong>{money(result.totalCost)}</strong>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-muted-foreground">Break-even price</span>
                    <strong>{money(result.breakEven)}</strong>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-muted-foreground">Payment fee</span>
                    <strong>{money(result.payment)}</strong>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-muted-foreground">Sales commission</span>
                    <strong>{money(result.commission)}</strong>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-muted-foreground">Tax reserve</span>
                    <strong>{money(result.tax)}</strong>
                  </div>
                  <div className="flex justify-between gap-3 border-t pt-3">
                    <span className="font-semibold">Estimated net profit</span>
                    <strong className={result.profit >= 0 ? "text-success" : "text-destructive"}>
                      {money(result.profit)}
                    </strong>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-muted-foreground">Net margin</span>
                    <strong>{result.margin.toFixed(1)}%</strong>
                  </div>
                </div>
                <Button className="mt-5 w-full" onClick={() => void copy()}>
                  <Copy className="mr-2 size-4" />
                  Copy quote summary
                </Button>
              </>
            ) : (
              <p role="alert" className="mt-3 text-sm text-destructive">
                Check the inputs. Costs and percentages must be valid, and payment fee + commission
                + tax + target margin must total less than 100%.
              </p>
            )}
          </div>
          <div className="rounded-2xl border bg-card p-5">
            <h3 className="font-semibold">AI pricing review</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Ask the configured AI provider to review your assumptions, identify missing costs and
              suggest safe pricing experiments. The AI cannot verify tax obligations, competitor
              prices or customer demand from these inputs alone.
            </p>
            <div className="mt-4 space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="pricing-ai-language">Review language</Label>
                <select
                  id="pricing-ai-language"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={aiLanguage}
                  onChange={(e) => setAiLanguage(e.target.value as typeof aiLanguage)}
                >
                  <option>English</option>
                  <option>French</option>
                  <option>Kinyarwanda</option>
                </select>
              </div>
              <Button
                className="w-full"
                variant="outline"
                onClick={() => void reviewWithAi()}
                disabled={aiBusy || !result.valid || result.denominator <= 0}
              >
                <Sparkles className="mr-2 size-4" />
                {aiBusy ? "Reviewing assumptions…" : "Review this price with AI"}
              </Button>
              {aiReview && (
                <div className="rounded-xl border bg-background p-4">
                  <p className="mb-2 text-sm font-semibold">AI review — advisory only</p>
                  <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-6">
                    {aiReview}
                  </pre>
                </div>
              )}
            </div>
          </div>
          <div className="rounded-2xl border border-warning/40 bg-warning/10 p-4 text-sm leading-6">
            <strong>Pricing controls and safeguards</strong>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
              <li>Never quote below break-even unless you intentionally approve a loss-leader.</li>
              <li>
                Keep client advertising spend and platform subscriptions itemised and preferably
                prepaid.
              </li>
              <li>
                Do not assume commissions, tax or payment fees are zero; enter confirmed rates.
              </li>
              <li>
                Admin reviews and approves every final price, discount, campaign and payment
                request.
              </li>
              <li>
                This calculator runs in the admin browser and does not save or publish prices
                automatically.
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
