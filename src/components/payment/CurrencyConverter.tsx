import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const CURRENCIES = ["RWF", "USD", "USDT", "EUR", "GBP", "KES", "UGX", "TZS"] as const;
type Currency = (typeof CURRENCIES)[number];

type RateResponse = {
  result?: string;
  base_code?: string;
  rates?: Record<string, number>;
  time_last_update_utc?: string;
};

const API_URL = "https://open.er-api.com/v6/latest/USD";

function format(value: number, currency: Currency) {
  if (currency === "USDT") {
    return `${new Intl.NumberFormat("en-US", {
      maximumFractionDigits: 6,
    }).format(value)} USDT`;
  }

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits:
      currency === "RWF" || currency === "UGX" || currency === "TZS" ? 0 : 2,
  }).format(value);
}

export function CurrencyConverter() {
  const [amount, setAmount] = useState("1");
  const [from, setFrom] = useState<Currency>("USD");
  const [to, setTo] = useState<Currency>("RWF");
  const [rates, setRates] = useState<Record<string, number> | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadRates = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(API_URL, {
        headers: { Accept: "application/json" },
      });

      if (!response.ok) {
        throw new Error("Exchange-rate service is unavailable.");
      }

      const payload = (await response.json()) as RateResponse;

      if (payload.result !== "success" || payload.base_code !== "USD" || !payload.rates) {
        throw new Error("Exchange-rate data could not be verified.");
      }

      const supported = CURRENCIES.filter((code) => code !== "USDT");
      const hasMissingRate = supported.some((code) => {
        const rate = payload.rates?.[code];
        return typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0;
      });

      if (hasMissingRate) {
        throw new Error("Some requested currency rates are unavailable.");
      }

      setRates({ ...payload.rates, USDT: 1 });
      setUpdatedAt(payload.time_last_update_utc ?? null);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not load exchange rates.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRates();
  }, [loadRates]);

  const converted = useMemo(() => {
    const numeric = Number(amount);

    if (!rates || !Number.isFinite(numeric) || numeric < 0) {
      return null;
    }

    const fromRate = rates[from];
    const toRate = rates[to];

    if (!fromRate || !toRate) {
      return null;
    }

    return (numeric / fromRate) * toRate;
  }, [amount, from, rates, to]);

  return (
    <section
      className="rounded-2xl border bg-card p-5 sm:p-6"
      aria-label="Currency converter"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Currency converter</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Indicative live exchange-rate estimate.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void loadRates()}
          disabled={loading}
        >
          <RefreshCw className={`mr-2 size-4 ${loading ? "animate-spin" : ""}`} />
          Refresh rates
        </Button>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_1fr]">
        <div className="space-y-1.5">
          <Label htmlFor="currency-amount">Amount</Label>
          <Input
            id="currency-amount"
            type="number"
            min="0"
            step="any"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="currency-from">From</Label>
          <select
            id="currency-from"
            className="h-10 w-full rounded-md border bg-background px-3 text-sm"
            value={from}
            onChange={(event) => setFrom(event.target.value as Currency)}
          >
            {CURRENCIES.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="currency-to">To</Label>
          <select
            id="currency-to"
            className="h-10 w-full rounded-md border bg-background px-3 text-sm"
            value={to}
            onChange={(event) => setTo(event.target.value as Currency)}
          >
            {CURRENCIES.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-4 rounded-xl bg-muted/50 p-4" aria-live="polite">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">
          Estimated result
        </p>
        <p className="mt-1 text-2xl font-bold tabular-nums">
          {loading && !rates
            ? "Loading rates…"
            : converted === null
              ? "—"
              : format(converted, to)}
        </p>
        {updatedAt && (
          <p className="mt-1 text-xs text-muted-foreground">
            Rate updated: {updatedAt}
          </p>
        )}
        {error && (
          <p role="status" className="mt-2 text-xs text-destructive">
            {error} Refresh to try again.
          </p>
        )}
      </div>

      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        Estimates only; payment and wallet balances are not converted or changed. USDT is
        treated as 1 USD for display and may trade away from that value. Final RWF payment
        amounts continue to use the agency's configured payment rate; network, provider and
        settlement fees may apply.
      </p>
    </section>
  );
}
