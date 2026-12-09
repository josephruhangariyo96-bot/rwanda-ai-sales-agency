import { useMemo, useState } from "react";
import { Calculator, Megaphone, TrendingUp } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  calculateAdvertising,
  calculateBusinessProfit,
} from "@/lib/admin-calculations";

const money = (value: number, currency: string) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);

const businessProfitNote = [
  "Estimate operating profit from actual sales and costs.",
  "This is a planning estimate, not an accounting or tax statement.",
].join(" ");
const paymentTaxNote = [
  "Payment fees and tax reserve are calculated as percentages of sales.",
  "Enter only a tax rate confirmed for your business.",
].join(" ");
const advertisingNote = [
  "Model clicks, customer conversions and estimated sales using your own campaign assumptions.",
  "Results are not guaranteed.",
].join(" ");
const advertisingCaution = [
  "ROAS is revenue divided by ad spend; it is not profit.",
  "Deduct product costs, payment fees, taxes, refunds and fulfilment before deciding whether a campaign is profitable.",
  "Keep client ad budgets prepaid and obtain written approval before launching.",
].join(" ");

type NumberFieldProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  suffix?: string;
};

function NumberField({ id, label, value, onChange, suffix }: NumberFieldProps) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>
        {label}
        {suffix ? ` (${suffix})` : ""}
      </Label>
      <Input
        id={id}
        type="number"
        min="0"
        step="0.01"
        inputMode="decimal"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

export function BusinessProfitAndAdCalculator() {
  const [currency, setCurrency] = useState("USD");
  const [revenue, setRevenue] = useState("1000");
  const [direct, setDirect] = useState("300");
  const [operating, setOperating] = useState("150");
  const [marketing, setMarketing] = useState("100");
  const [fees, setFees] = useState("3");
  const [tax, setTax] = useState("0");
  const [budget, setBudget] = useState("200");
  const [cpc, setCpc] = useState("0.5");
  const [conversion, setConversion] = useState("5");
  const [averageOrder, setAverageOrder] = useState("50");

  const business = useMemo(
    () =>
      calculateBusinessProfit({
        revenue: Number(revenue),
        directCosts: Number(direct),
        operatingCosts: Number(operating),
        marketingCosts: Number(marketing),
        paymentFeePercent: Number(fees),
        taxReservePercent: Number(tax),
      }),
    [revenue, direct, operating, marketing, fees, tax],
  );

  const ads = useMemo(
    () =>
      calculateAdvertising({
        budget: Number(budget),
        costPerClick: Number(cpc),
        conversionPercent: Number(conversion),
        averageOrderValue: Number(averageOrder),
      }),
    [budget, cpc, conversion, averageOrder],
  );

  return (
    <section className="space-y-6">
      <div className="rounded-2xl border bg-card p-5">
        <div className="flex items-center gap-2">
          <Calculator className="size-5 text-primary" />
          <h2 className="text-xl font-semibold">Business Profit Calculator</h2>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">{businessProfitNote}</p>
        <div className="mt-4 flex max-w-xs items-center gap-3">
          <Label htmlFor="business-currency">Currency</Label>
          <select
            id="business-currency"
            className="h-10 rounded-md border bg-background px-3 text-sm"
            value={currency}
            onChange={(event) => setCurrency(event.target.value)}
          >
            <option value="USD">USD</option>
            <option value="RWF">RWF</option>
          </select>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <NumberField
            id="bp-revenue"
            label="Sales revenue"
            value={revenue}
            onChange={setRevenue}
          />
          <NumberField
            id="bp-direct"
            label="Direct costs / cost of goods"
            value={direct}
            onChange={setDirect}
          />
          <NumberField
            id="bp-operating"
            label="Operating expenses"
            value={operating}
            onChange={setOperating}
          />
          <NumberField
            id="bp-marketing"
            label="Marketing expenses"
            value={marketing}
            onChange={setMarketing}
          />
          <NumberField
            id="bp-fees"
            label="Payment fees"
            suffix="%"
            value={fees}
            onChange={setFees}
          />
          <NumberField
            id="bp-tax"
            label="Tax reserve"
            suffix="%"
            value={tax}
            onChange={setTax}
          />
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-muted/50 p-4">
            <p className="text-sm text-muted-foreground">
              Estimated net operating profit
            </p>
            <p
              className={`mt-1 text-2xl font-bold ${
                business.profit >= 0 ? "text-success" : "text-destructive"
              }`}
            >
              {business.valid ? money(business.profit, currency) : "Check inputs"}
            </p>
          </div>
          <div className="rounded-xl bg-muted/50 p-4">
            <p className="text-sm text-muted-foreground">Profit margin</p>
            <p className="mt-1 text-2xl font-bold">
              {business.valid ? `${business.margin.toFixed(1)}%` : "—"}
            </p>
          </div>
          <div className="rounded-xl bg-muted/50 p-4">
            <p className="text-sm text-muted-foreground">
              Break-even sales target
            </p>
            <p className="mt-1 text-2xl font-bold">
              {business.valid ? money(business.breakEven, currency) : "—"}
            </p>
          </div>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">{paymentTaxNote}</p>
      </div>
      <div className="rounded-2xl border bg-card p-5">
        <div className="flex items-center gap-2">
          <Megaphone className="size-5 text-primary" />
          <h2 className="text-xl font-semibold">Advertising Budget &amp; ROAS Calculator</h2>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">{advertisingNote}</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <NumberField
            id="ad-budget"
            label="Ad budget"
            value={budget}
            onChange={setBudget}
          />
          <NumberField
            id="ad-cpc"
            label="Expected cost per click"
            value={cpc}
            onChange={setCpc}
          />
          <NumberField
            id="ad-conversion"
            label="Click-to-customer conversion"
            suffix="%"
            value={conversion}
            onChange={setConversion}
          />
          <NumberField
            id="ad-order"
            label="Average order value"
            value={averageOrder}
            onChange={setAverageOrder}
          />
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl bg-muted/50 p-4">
            <p className="text-sm text-muted-foreground">Estimated clicks</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">
              {ads.valid ? Math.floor(ads.clicks).toLocaleString() : "—"}
            </p>
          </div>
          <div className="rounded-xl bg-muted/50 p-4">
            <p className="text-sm text-muted-foreground">Estimated customers</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">
              {ads.valid ? ads.customers.toFixed(1) : "—"}
            </p>
          </div>
          <div className="rounded-xl bg-muted/50 p-4">
            <p className="text-sm text-muted-foreground">Estimated sales</p>
            <p className="mt-1 text-2xl font-bold">
              {ads.valid ? money(ads.sales, currency) : "—"}
            </p>
          </div>
          <div className="rounded-xl bg-muted/50 p-4">
            <p className="text-sm text-muted-foreground">ROAS</p>
            <p className="mt-1 flex items-center gap-2 text-2xl font-bold">
              <TrendingUp className="size-5" />
              {ads.valid ? `${ads.roas.toFixed(2)}x` : "—"}
            </p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
          <span>
            Estimated customer acquisition cost:{" "}
            <strong className="text-foreground">
              {ads.valid ? money(ads.costPerCustomer, currency) : "—"}
            </strong>
          </span>
          <span>
            Sales minus ad spend (before product and operating costs):{" "}
            <strong className="text-foreground">
              {ads.valid ? money(ads.netBeforeOtherCosts, currency) : "—"}
            </strong>
          </span>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">{advertisingCaution}</p>
      </div>
    </section>
  );
}
