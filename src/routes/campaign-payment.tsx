import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/site/PageHeader";
import { getPublicConfig, lookupCampaignInvoice, submitCampaignInvoiceCryptoProof, submitCampaignInvoiceMomoProof } from "@/lib/public.functions";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/campaign-payment")({
  head: () => pageHead(
    "Campaign invoice payment | Rwanda AI Sales Agency",
    "View an Admin-issued advertising quote and submit MTN Mobile Money or USDT TRC20 payment details for manual verification.",
    { path: "/campaign-payment" },
  ),
  component: CampaignPaymentPage,
});

function CampaignPaymentPage() {
  const fetchConfig = useServerFn(getPublicConfig);
  const configQuery = useQuery({ queryKey: ["public-config"], queryFn: () => fetchConfig() });
  const config = configQuery.data ?? { momo: { number: null, accountName: null, rate: null }, crypto: { enabled: false, wallet: null, asset: "USDT", network: "TRC20" } };
  const lookup = useServerFn(lookupCampaignInvoice);
  const momoProof = useServerFn(submitCampaignInvoiceMomoProof);
  const cryptoProof = useServerFn(submitCampaignInvoiceCryptoProof);
  const [reference, setReference] = useState("");
  const [email, setEmail] = useState("");
  const [invoice, setInvoice] = useState<Awaited<ReturnType<typeof lookupCampaignInvoice>> | null>(null);
  const [method, setMethod] = useState<"momo" | "crypto">("momo");
  const [payerNumber, setPayerNumber] = useState("");
  const [transactionId, setTransactionId] = useState("");
  const [txHash, setTxHash] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function findInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const result = await lookup({ data: { reference: reference.trim(), email: email.trim() } });
      setInvoice(result);
      if (!result.ok) setMessage("Invoice not found. Check the reference and customer email, or contact the agency.");
      else if (result.status !== "awaiting_payment") setMessage("This invoice is not currently accepting payment proof. Check its status below.");
      else setMessage("Invoice found. Match the amount and recipient before paying.");
    } catch {
      setInvoice(null);
      setMessage("Invoice lookup failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function submitProof(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const result = method === "momo"
        ? await momoProof({ data: { reference: reference.trim(), email: email.trim(), payerMomoNumber: payerNumber.trim(), transactionId: transactionId.trim() } })
        : await cryptoProof({ data: { reference: reference.trim(), email: email.trim(), txHash: txHash.trim() } });
      if (result.ok) {
        setMessage("Payment proof submitted. The campaign remains inactive until Admin verifies the actual transaction.");
        const refreshed = await lookup({ data: { reference: reference.trim(), email: email.trim() } });
        setInvoice(refreshed);
      } else {
        setMessage(result.error === "duplicate_transaction"
          ? "That transaction reference has already been submitted."
          : result.error === "crypto_disabled"
            ? "USDT TRC20 is not enabled at the moment. Contact Admin for payment instructions."
            : "The proof could not be submitted. Confirm the invoice is awaiting payment and try again.");
      }
    } catch {
      setMessage("Payment proof could not be submitted. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const invoiceData = invoice?.ok ? invoice : null;
  const total = invoiceData?.totalUsd ?? 0;

  return (
    <>
      <PageHeader title="Advertising campaign invoice" subtitle="View the quote issued by Admin and submit payment details for manual verification." />
      <main className="mx-auto max-w-3xl space-y-6 px-4 py-10">
        <form onSubmit={(event) => void findInvoice(event)} className="space-y-4 rounded-2xl border bg-card p-5">
          <h2 className="text-lg font-semibold">Find your invoice</h2>
          <div className="space-y-2">
            <Label htmlFor="campaign-invoice-reference">Invoice reference</Label>
            <Input id="campaign-invoice-reference" required value={reference} onChange={(event) => setReference(event.target.value)} placeholder="RAS-AD-XXXXXXXX" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="campaign-invoice-email">Customer email</Label>
            <Input id="campaign-invoice-email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
          </div>
          <Button type="submit" disabled={busy}>{busy ? "Checking…" : "Find invoice"}</Button>
        </form>

        {invoiceData && (
          <section className="space-y-4 rounded-2xl border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">{invoiceData.reference}</h2>
              <span className="rounded-full border px-3 py-1 text-xs">{invoiceData.status}</span>
            </div>
            <p className="text-sm">{invoiceData.description}</p>
            <div className="grid gap-2 rounded-xl bg-muted/40 p-4 text-sm sm:grid-cols-3">
              <p>Service fee: <strong>{Number(invoiceData.serviceFeeUsd).toFixed(2)} USD</strong></p>
              <p>Ad budget: <strong>{Number(invoiceData.adBudgetUsd).toFixed(2)} USD</strong></p>
              <p>Total due: <strong>{Number(total).toFixed(2)} USD</strong></p>
            </div>
            {invoiceData.expiresAt && <p className="text-xs text-muted-foreground">Quote expires: {new Date(invoiceData.expiresAt).toLocaleString()}</p>}
            {invoiceData.status === "awaiting_payment" && (
              <>
                <div className="space-y-3">
                  <Label>Choose payment method</Label>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant={method === "momo" ? "default" : "outline"} onClick={() => setMethod("momo")}>MTN Mobile Money</Button>
                    <Button type="button" variant={method === "crypto" ? "default" : "outline"} onClick={() => setMethod("crypto")}>USDT TRC20</Button>
                  </div>
                </div>
                {method === "momo" ? (
                  <div className="space-y-3 rounded-xl border p-4">
                    <h3 className="font-semibold">MTN Mobile Money</h3>
                    <p className="text-sm">Pay the amount confirmed in your quote to the agency's official MTN MoMo receiving number:</p>
                    <p className="break-all font-semibold">{config.momo.number ?? "Contact Admin to confirm the official receiving number."}</p>
                    {config.momo.accountName && <p className="text-sm text-muted-foreground">Account name: {config.momo.accountName}</p>}
                    <form onSubmit={(event) => void submitProof(event)} className="space-y-3">
                      <div className="space-y-2"><Label htmlFor="campaign-payer-number">Your MoMo payer number</Label><Input id="campaign-payer-number" required value={payerNumber} onChange={(event) => setPayerNumber(event.target.value)} /></div>
                      <div className="space-y-2"><Label htmlFor="campaign-momo-transaction">MoMo transaction ID</Label><Input id="campaign-momo-transaction" required value={transactionId} onChange={(event) => setTransactionId(event.target.value)} /></div>
                      <Button type="submit" disabled={busy}>{busy ? "Submitting…" : "Submit MoMo proof"}</Button>
                    </form>
                  </div>
                ) : (
                  <div className="space-y-3 rounded-xl border p-4">
                    <h3 className="font-semibold">USDT on TRON (TRC20)</h3>
                    {config.crypto.enabled && config.crypto.wallet ? (
                      <>
                        <p className="text-sm">Send only the quoted USDT amount on the TRC20 network to this configured address:</p>
                        <p className="break-all font-mono text-sm font-semibold">{config.crypto.wallet}</p>
                        <form onSubmit={(event) => void submitProof(event)} className="space-y-3">
                          <div className="space-y-2"><Label htmlFor="campaign-tron-hash">TRON transaction hash</Label><Input id="campaign-tron-hash" required value={txHash} onChange={(event) => setTxHash(event.target.value)} /></div>
                          <Button type="submit" disabled={busy}>{busy ? "Submitting…" : "Submit USDT proof"}</Button>
                        </form>
                      </>
                    ) : <p className="text-sm text-muted-foreground">USDT TRC20 is not currently enabled. Contact Admin before sending any funds.</p>}
                  </div>
                )}
              </>
            )}
            <p className="text-xs text-muted-foreground">Submitting a transaction ID or hash is not confirmation of payment. Admin checks the actual receiving account or blockchain transaction. Do not send funds to an address that has not been confirmed on this invoice screen.</p>
          </section>
        )}
        {message && <p role="status" className="rounded-xl border p-4 text-sm">{message}</p>}
      </main>
    </>
  );
}
