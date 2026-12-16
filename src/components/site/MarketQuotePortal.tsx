import { useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { lookupMarketplaceQuote, respondToMarketplaceQuote } from "@/lib/public.functions";
import { useI18n } from "@/lib/i18n";

type Quote = {
  ok: boolean;
  error?: string;
  order_number?: string;
  service?: string;
  quantity?: number;
  unit_price?: number | null;
  total_amount?: number | null;
  currency?: string;
  quote_status?: string;
  quote_expires_at?: string | null;
  quote_note?: string | null;
};

export function MarketQuotePortal() {
  const { lang } = useI18n();
  const lookupQuote = useServerFn(lookupMarketplaceQuote);
  const respondQuote = useServerFn(respondToMarketplaceQuote);
  const [orderNumber, setOrderNumber] = useState("");
  const [email, setEmail] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const rw = lang === "rw";
  const fr = lang === "fr";

  const labels = {
    title: rw ? "Reba igiciro wahawe" : fr ? "Consulter votre devis" : "Review your quotation",
    intro: rw
      ? "Andika nimero y'ubusabe na email wakoresheje kugira ngo urebe igiciro n'amabwiriza."
      : fr
        ? "Saisissez votre numéro de demande et votre e-mail pour consulter le devis et ses conditions."
        : "Enter your order request number and email to review the quotation and its terms.",
    order: rw ? "Nimero y'ubusabe" : fr ? "Numéro de demande" : "Order request number",
    email: "Email",
    lookup: rw ? "Reba quotation" : fr ? "Consulter le devis" : "Find quotation",
    accept: rw ? "Emera igiciro" : fr ? "Accepter le devis" : "Accept quotation",
    reject: rw ? "Anga igiciro" : fr ? "Refuser le devis" : "Reject quotation",
    accepted: rw
      ? "Wemeye quotation. Admin ashobora kugutegurira ubusabe bwo kwishyura."
      : fr
        ? "Devis accepté. L'administrateur peut maintenant préparer la demande de paiement."
        : "Quotation accepted. An administrator can now prepare your payment request.",
    rejected: rw ? "Wanze quotation." : fr ? "Devis refusé." : "Quotation rejected.",
    pending: rw
      ? "Itegereje igisubizo cyawe"
      : fr
        ? "En attente de votre réponse"
        : "Awaiting your response",
    notFound: rw
      ? "Nta quotation ibonetse. Ongera urebe nimero na email."
      : fr
        ? "Aucun devis trouvé. Vérifiez le numéro et l'e-mail."
        : "No quotation found. Check the request number and email.",
    failed: rw
      ? "Ntibyashobotse. Ongera ugerageze nyuma."
      : fr
        ? "Une erreur s'est produite. Veuillez réessayer."
        : "Something went wrong. Please try again.",
  };

  const findQuote = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    setQuote(null);
    try {
      const result = (await lookupQuote({
        data: {
          orderNumber: orderNumber.trim().toUpperCase(),
          customerEmail: email.trim(),
        },
      })) as Quote;
      if (!result?.ok || !result.order_number) throw new Error("not_found");
      setQuote(result);
    } catch {
      setError(labels.notFound);
    } finally {
      setBusy(false);
    }
  };

  const decide = async (decision: "accepted" | "rejected") => {
    if (!quote?.order_number) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await respondQuote({
        data: {
          orderNumber: quote.order_number,
          customerEmail: email.trim(),
          decision,
        },
      });
      if (!result?.ok) throw new Error("not_updated");
      setQuote((current) =>
        current ? { ...current, quote_status: result.quote_status ?? decision } : current,
      );
      setMessage(decision === "accepted" ? labels.accepted : labels.rejected);
    } catch {
      setError(labels.failed);
    } finally {
      setBusy(false);
    }
  };

  const amount = (value: number | null | undefined) => {
    if (value == null) return "—";
    const digits = quote?.currency === "RWF" ? 0 : 6;
    return new Intl.NumberFormat("en-US", { maximumFractionDigits: digits }).format(value);
  };

  return (
    <section
      id="market-quotation"
      className="mt-8 rounded-2xl border border-primary/25 bg-card p-6 sm:p-8"
    >
      <div>
        <h2 className="text-xl font-bold">{labels.title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{labels.intro}</p>
      </div>
      <form onSubmit={findQuote} className="mt-5 grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm">
          <span>{labels.order}</span>
          <input
            value={orderNumber}
            onChange={(event) => setOrderNumber(event.target.value)}
            required
            minLength={8}
            maxLength={40}
            autoComplete="off"
            className="h-10 w-full rounded-lg border border-input bg-background px-3"
          />
        </label>
        <label className="space-y-1 text-sm">
          <span>{labels.email}</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            maxLength={254}
            autoComplete="email"
            className="h-10 w-full rounded-lg border border-input bg-background px-3"
          />
        </label>
        <div className="sm:col-span-2">
          <Button type="submit" disabled={busy}>
            <Search className="mr-2 size-4" />
            {busy ? "…" : labels.lookup}
          </Button>
        </div>
      </form>
      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}
      {quote?.ok && (
        <div className="mt-5 rounded-xl border bg-background p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-mono font-semibold">{quote.order_number}</p>
              <p className="text-sm text-muted-foreground">{quote.service}</p>
            </div>
            <span className="rounded-full bg-muted px-3 py-1 text-xs">
              {quote.quote_status === "sent" ? labels.pending : quote.quote_status}
            </span>
          </div>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-muted-foreground">Quantity</dt>
              <dd className="font-semibold">{quote.quantity ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Unit price</dt>
              <dd className="font-semibold">
                {quote.currency} {amount(quote.unit_price)}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Total</dt>
              <dd className="text-lg font-bold">
                {quote.currency} {amount(quote.total_amount)}
              </dd>
            </div>
          </dl>
          {quote.quote_note && <p className="mt-3 text-sm">{quote.quote_note}</p>}
          {quote.quote_expires_at && (
            <p className="mt-2 text-xs text-muted-foreground">
              Expires: {new Date(quote.quote_expires_at).toLocaleString()}
            </p>
          )}
          {quote.quote_status === "sent" && (
            <div className="mt-4 flex flex-wrap gap-2">
              <Button type="button" disabled={busy} onClick={() => void decide("accepted")}>
                <CheckCircle2 className="mr-2 size-4" /> {labels.accept}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => void decide("rejected")}
              >
                {labels.reject}
              </Button>
            </div>
          )}
          {quote.quote_status === "accepted" && (
            <p className="mt-4 text-sm text-primary">{labels.accepted}</p>
          )}
          {quote.quote_status === "rejected" && (
            <p className="mt-4 text-sm text-muted-foreground">{labels.rejected}</p>
          )}
        </div>
      )}
      {message && (
        <p role="status" className="mt-3 text-sm text-primary">
          {message}
        </p>
      )}
    </section>
  );
}
