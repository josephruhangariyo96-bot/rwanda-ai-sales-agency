import { useState, type FormEvent } from "react";
import { CheckCircle2, CreditCard, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";

type PaymentInfo = {
  ok: boolean;
  error?: string;
  reference?: string;
  service?: string;
  amount?: number;
  currency?: string;
  method?: string;
  status?: string;
  momo_number?: string | null;
  momo_account_name?: string | null;
  crypto_enabled?: boolean;
  crypto_wallet_address?: string | null;
  crypto_asset?: string | null;
  crypto_network?: string | null;
};

export function MarketPaymentPortal() {
  const { lang } = useI18n();
  const rw = lang === "rw";
  const fr = lang === "fr";
  const [reference, setReference] = useState("");
  const [email, setEmail] = useState("");
  const [payerNumber, setPayerNumber] = useState("");
  const [transaction, setTransaction] = useState("");
  const [payment, setPayment] = useState<PaymentInfo | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const labels = {
    title: rw ? "Kwishyura order yawe" : fr ? "Payer votre commande" : "Pay for your order",
    intro: rw
      ? "Niba warahawe quotation na payment reference, shyiramo reference na email wakoresheje."
      : fr
        ? "Si vous avez reçu un devis et une référence de paiement, saisissez la référence et votre e-mail."
        : "If you received a quotation and payment reference, enter the reference and your email.",
    ref: rw ? "Payment reference" : fr ? "Référence de paiement" : "Payment reference",
    email: "Email",
    lookup: rw
      ? "Reba uburyo bwo kwishyura"
      : fr
        ? "Voir les instructions"
        : "View payment instructions",
    momo: rw ? "Ohereza kuri MTN MoMo" : fr ? "Envoyer par MTN MoMo" : "Send with MTN MoMo",
    wallet: rw ? "USDT wallet" : fr ? "Portefeuille USDT" : "USDT wallet",
    payer: rw ? "Numero wakoresheje" : fr ? "Numéro de l'expéditeur" : "Payer phone number",
    tx: rw
      ? "Transaction ID cyangwa Tx hash"
      : fr
        ? "ID de transaction ou hash"
        : "Transaction ID or Tx hash",
    submit: rw ? "Ohereza gihamya y'ubwishyu" : fr ? "Envoyer la preuve" : "Submit payment proof",
    sent: rw
      ? "Gihamya yoherejwe. Admin azabanza kugenzura ubwishyu."
      : fr
        ? "Preuve envoyée. L'administrateur vérifiera le paiement."
        : "Proof submitted. An admin must verify the payment.",
    pending: rw ? "Iri kwishyurwa" : fr ? "En attente" : "Pending",
    submitted: rw
      ? "Yoherejwe, itegereje igenzura"
      : fr
        ? "Soumis, en attente de vérification"
        : "Submitted, awaiting review",
    verified: rw ? "Yemejwe" : fr ? "Vérifié" : "Verified",
    rejected: rw ? "Yanzwe" : fr ? "Rejeté" : "Rejected",
    failed: rw
      ? "Ntibyashobotse. Reba reference na email wongere ugerageze."
      : fr
        ? "Échec. Vérifiez la référence et l'e-mail."
        : "Could not process this request. Check the reference and email.",
    notReady: rw
      ? "Ubu buryo bwo kwishyura ntibuboneka. Twandikire."
      : fr
        ? "Cette méthode n'est pas disponible. Contactez-nous."
        : "This payment method is not available. Contact us.",
  };

  const lookup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setPayment(null);
    setSubmitted(false);
    try {
      const { data, error: rpcError } = await supabase.rpc(
        "lookup_marketplace_order_payment" as never,
        { p_reference: reference.trim(), p_email: email.trim() } as never,
      );
      if (rpcError) throw rpcError;
      const result = data as unknown as PaymentInfo;
      if (!result?.ok) throw new Error(result?.error || "not_found");
      setPayment(result);
    } catch {
      setError(labels.failed);
    } finally {
      setBusy(false);
    }
  };

  const sendProof = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { data, error: rpcError } = await supabase.rpc(
        "submit_marketplace_order_payment_proof" as never,
        {
          p_reference: reference.trim(),
          p_email: email.trim(),
          p_payer_number: payerNumber.trim(),
          p_transaction_reference: transaction.trim(),
        } as never,
      );
      if (rpcError) throw rpcError;
      const result = data as unknown as { ok?: boolean };
      if (!result?.ok) throw new Error("not_submitted");
      setSubmitted(true);
      setPayment((current) => (current ? { ...current, status: "submitted" } : current));
    } catch {
      setError(labels.failed);
    } finally {
      setBusy(false);
    }
  };

  const statusLabel =
    payment?.status === "verified"
      ? labels.verified
      : payment?.status === "rejected"
        ? labels.rejected
        : payment?.status === "submitted"
          ? labels.submitted
          : labels.pending;

  return (
    <section
      className="mt-8 rounded-2xl border border-border bg-card p-6 sm:p-8"
      id="market-payment"
    >
      <div className="flex items-center gap-3">
        <span className="rounded-xl bg-primary/10 p-3 text-primary">
          <CreditCard className="size-5" />
        </span>
        <div>
          <h2 className="text-xl font-bold">{labels.title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{labels.intro}</p>
        </div>
      </div>
      <form onSubmit={lookup} className="mt-5 grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm">
          <span>{labels.ref}</span>
          <input
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            required
            maxLength={40}
            className="h-10 w-full rounded-lg border border-input bg-background px-3"
          />
        </label>
        <label className="space-y-1 text-sm">
          <span>{labels.email}</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            maxLength={254}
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
      {payment?.ok && (
        <div className="mt-5 rounded-xl border bg-background p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-semibold">{payment.service}</p>
              <p className="font-mono text-xs text-muted-foreground">{payment.reference}</p>
            </div>
            <span className="rounded-full bg-muted px-3 py-1 text-xs">{statusLabel}</span>
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums">
            {payment.currency}{" "}
            {Number(payment.amount || 0).toLocaleString(undefined, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </p>
          {payment.method === "momo" ? (
            payment.momo_number ? (
              <p className="mt-3 text-sm">
                {labels.momo}: <strong>{payment.momo_number}</strong>
                {payment.momo_account_name ? ` · ${payment.momo_account_name}` : ""}
              </p>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">{labels.notReady}</p>
            )
          ) : payment.crypto_enabled && payment.crypto_wallet_address ? (
            <p className="mt-3 break-all text-sm">
              {labels.wallet}:{" "}
              <strong>
                {payment.crypto_asset} · {payment.crypto_network}
              </strong>
              <br />
              {payment.crypto_wallet_address}
            </p>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">{labels.notReady}</p>
          )}
          {payment.status === "pending" && !submitted && (
            <form onSubmit={sendProof} className="mt-5 grid gap-3 sm:grid-cols-2">
              {payment.method === "momo" && (
                <label className="space-y-1 text-sm">
                  <span>{labels.payer}</span>
                  <input
                    value={payerNumber}
                    onChange={(e) => setPayerNumber(e.target.value)}
                    maxLength={40}
                    className="h-10 w-full rounded-lg border border-input bg-background px-3"
                  />
                </label>
              )}
              <label className="space-y-1 text-sm sm:col-span-2">
                <span>{labels.tx}</span>
                <input
                  value={transaction}
                  onChange={(e) => setTransaction(e.target.value)}
                  minLength={8}
                  maxLength={180}
                  required
                  className="h-10 w-full rounded-lg border border-input bg-background px-3"
                />
              </label>
              <div className="sm:col-span-2">
                <Button type="submit" disabled={busy}>
                  {busy ? "…" : labels.submit}
                </Button>
              </div>
            </form>
          )}
          {submitted && (
            <p role="status" className="mt-4 flex items-center gap-2 text-sm text-success">
              <CheckCircle2 className="size-4" />
              {labels.sent}
            </p>
          )}
          {payment.status === "submitted" && !submitted && (
            <p className="mt-4 text-sm text-muted-foreground">{labels.submitted}</p>
          )}
        </div>
      )}
      <p className="mt-4 text-xs text-muted-foreground">
        {rw
          ? "Ntuzigere wohereza PIN, password cyangwa seed phrase. Kwemeza ubwishyu bikorwa na Admin nyuma yo kugenzura konti yakiriye amafaranga."
          : fr
            ? "Ne partagez jamais votre code PIN, mot de passe ou phrase de récupération. Le paiement est vérifié manuellement par l'administrateur."
            : "Never share a PIN, password or seed phrase. Payment is confirmed manually by an administrator after checking the receiving account."}
      </p>
    </section>
  );
}
