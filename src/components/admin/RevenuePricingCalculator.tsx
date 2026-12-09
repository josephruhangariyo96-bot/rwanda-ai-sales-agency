import { useMemo, useState } from "react";
import { Copy, Calculator, Sparkles } from "lucide-react";
import { toast } from "sonner";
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
