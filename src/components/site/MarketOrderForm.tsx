import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { CheckCircle2, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getPublicConfig, submitMarketplaceOrder } from "@/lib/public.functions";
import { useI18n } from "@/lib/i18n";

type Props = { options: { value: string; label: string }[] };

export function MarketOrderForm({ options }: Props) {
  const { lang } = useI18n();
  const send = useServerFn(submitMarketplaceOrder);
  const loadConfig = useServerFn(getPublicConfig);
  const [paymentMethod, setPaymentMethod] = useState("momo");
  const configQuery = useQuery({
    queryKey: ["public-config"],
    queryFn: loadConfig,
    staleTime: 60_000,
  });
  const cryptoEnabled = configQuery.data?.crypto.enabled === true;
  const selectedPaymentMethod = cryptoEnabled ? paymentMethod : "momo";
  const mutation = useMutation({ mutationFn: send });
  const [orderNumber, setOrderNumber] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const rw = lang === "rw";
  const fr = lang === "fr";
  const labels = {
    title: rw
      ? "Ohereza ubusabe bw'ubuguzi"
      : fr
        ? "Envoyer une demande de commande"
        : "Submit an order request",
    intro: rw
      ? "Hitamo serivisi, utange ibisobanuro. Tuzagusubiza dufite igiciro n'ibyo twumvikanyeho mbere yo kwishyura."
      : fr
        ? "Choisissez un service et décrivez votre besoin. Nous vous répondrons avec un devis avant tout paiement."
        : "Choose a service and describe what you need. We will send a quotation for approval before any payment.",
    name: rw ? "Amazina yawe" : fr ? "Votre nom" : "Your name",
    email: "Email",
    phone: rw ? "Telefone (si ngombwa)" : fr ? "Téléphone (facultatif)" : "Phone (optional)",
    service: rw ? "Serivisi ushaka" : fr ? "Service souhaité" : "Service requested",
    details: rw
      ? "Sobanura ibyo ukeneye"
      : fr
        ? "Décrivez votre demande"
        : "Describe what you need",
    quantity: rw ? "Umubare" : fr ? "Quantité" : "Quantity",
    paymentMethod: rw ? "Uburyo bwo kwishyura" : fr ? "Mode de paiement" : "Payment method",
    paymentNotice: cryptoEnabled
      ? rw
        ? "Hitamo MTN MoMo (RWF) cyangwa USDT TRC20. Ntuzigere utanga PIN cyangwa ijambo ry'ibanga."
        : fr
          ? "Choisissez MTN MoMo (RWF) ou USDT TRC20. Ne communiquez jamais votre code PIN."
          : "Choose MTN MoMo (RWF) or USDT TRC20. Never share your PIN or password."
      : rw
        ? "MTN MoMo (RWF) ni yo nzira yo kwishyura iboneka ubu."
        : fr
          ? "MTN MoMo (RWF) est le seul moyen de paiement actuellement disponible."
          : "MTN MoMo (RWF) is the only payment method currently available.",
    consent: rw
      ? "Nemeye ko amakuru ntanze akoreshwa mu kunsubiza kuri ubu busabe."
      : fr
        ? "J'accepte l'utilisation de mes informations pour traiter cette demande."
        : "I agree that my details may be used to respond to this request.",
    submit: rw ? "Ohereza ubusabe" : fr ? "Envoyer la demande" : "Send order request",
    sending: rw ? "Birimo koherezwa..." : fr ? "Envoi..." : "Submitting...",
    success: rw
      ? "Ubusabe bwawe bwakiriwe. Nimero yabwo ni:"
      : fr
        ? "Votre demande a été reçue. Votre référence est :"
        : "Your request has been received. Your reference is:",
    next: rw
      ? "Tuzagusubiza twumvikane ku giciro n'uburyo bwo kwishyura. Nta mafaranga yishyuwe muri iyi ntambwe."
      : fr
        ? "Nous vous contacterons pour confirmer le prix et le paiement. Aucun paiement n'a été effectué à cette étape."
        : "We will contact you to agree the price and payment method. No payment has been taken at this stage.",
    failed: rw
      ? "Ntibyashobotse kohereza ubusabe. Ongera ugerageze nyuma."
      : fr
        ? "Impossible d'envoyer la demande. Veuillez réessayer."
        : "We could not submit the request. Please try again.",
    required: rw
      ? "Uzuza ibisabwa byose kandi wemere amabwiriza."
      : fr
        ? "Veuillez remplir les champs et accepter les conditions."
        : "Complete the required fields and accept the notice.",
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    const form = new FormData(event.currentTarget);
    if (!consent) {
      setError(labels.required);
      return;
    }
    try {
      const result = await mutation.mutateAsync({
        data: {
          customerName: String(form.get("customerName") ?? ""),
          customerEmail: String(form.get("customerEmail") ?? ""),
          customerPhone: String(form.get("customerPhone") ?? ""),
          service: String(form.get("service") ?? ""),
          description: String(form.get("description") ?? ""),
          quantity: Number(form.get("quantity") ?? 1),
          preferredPaymentMethod: selectedPaymentMethod as "momo" | "crypto",
          consent: true,
        },
      });
      if (result.ok) setOrderNumber(result.orderNumber);
      else setError(labels.failed);
    } catch {
      setError(labels.failed);
    }
  };

  if (orderNumber) {
    return (
      <section
        id="market-order"
        className="mt-10 rounded-2xl border border-success/40 bg-success/5 p-6"
        role="status"
      >
        <CheckCircle2 className="size-8 text-success" />
        <h2 className="mt-3 text-xl font-semibold">{labels.success}</h2>
        <p className="mt-2 rounded-lg bg-background p-3 font-mono font-semibold">{orderNumber}</p>
        <p className="mt-3 text-sm text-muted-foreground">{labels.next}</p>
      </section>
    );
  }

  return (
    <section
      id="market-order"
      className="mt-10 rounded-2xl border border-primary/25 bg-card p-6 sm:p-8"
    >
      <div className="flex items-center gap-3">
        <span className="rounded-xl bg-primary/10 p-3 text-primary">
          <ShoppingCart className="size-5" />
        </span>
        <div>
          <h2 className="text-xl font-bold">{labels.title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{labels.intro}</p>
        </div>
      </div>
      <form onSubmit={onSubmit} className="mt-6 grid gap-4 sm:grid-cols-2">
        <label className="space-y-1.5 text-sm">
          <span>{labels.name} *</span>
          <input
            name="customerName"
            required
            minLength={2}
            maxLength={120}
            autoComplete="name"
            className="h-10 w-full rounded-lg border border-input bg-background px-3"
          />
        </label>
        <label className="space-y-1.5 text-sm">
          <span>{labels.email} *</span>
          <input
            name="customerEmail"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            className="h-10 w-full rounded-lg border border-input bg-background px-3"
          />
        </label>
        <label className="space-y-1.5 text-sm">
          <span>{labels.phone}</span>
          <input
            name="customerPhone"
            type="tel"
            maxLength={30}
            autoComplete="tel"
            className="h-10 w-full rounded-lg border border-input bg-background px-3"
          />
        </label>
        <label className="space-y-1.5 text-sm">
          <span>{labels.service} *</span>
          <select
            name="service"
            required
            defaultValue=""
            className="h-10 w-full rounded-lg border border-input bg-background px-3"
          >
            <option value="" disabled>
              —
            </option>
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1.5 text-sm">
          <span>{labels.paymentMethod} *</span>
          <select
            name="preferredPaymentMethod"
            required
            value={selectedPaymentMethod}
            onChange={(event) => setPaymentMethod(event.target.value)}
            className="h-10 w-full rounded-lg border border-input bg-background px-3"
          >
            <option value="momo">MTN MoMo (RWF)</option>
            {cryptoEnabled && <option value="crypto">USDT TRC20 (USDT)</option>}
          </select>
          <p className="text-xs text-muted-foreground">{labels.paymentNotice}</p>
        </label>
        <label className="space-y-1.5 text-sm">
          <span>{labels.quantity} *</span>
          <input
            name="quantity"
            type="number"
            min={1}
            max={20}
            defaultValue={1}
            required
            className="h-10 w-full rounded-lg border border-input bg-background px-3"
          />
        </label>
        <label className="space-y-1.5 text-sm sm:col-span-2">
          <span>{labels.details} *</span>
          <textarea
            name="description"
            required
            minLength={10}
            maxLength={2000}
            rows={4}
            className="w-full rounded-lg border border-input bg-background p-3"
          />
        </label>
        <label className="flex items-start gap-2 text-sm text-muted-foreground sm:col-span-2">
          <input
            type="checkbox"
            checked={consent}
            onChange={(event) => setConsent(event.target.checked)}
            className="mt-1"
          />
          <span>{labels.consent}</span>
        </label>
        {error && (
          <p role="alert" className="text-sm text-destructive sm:col-span-2">
            {error}
          </p>
        )}
        <div className="sm:col-span-2">
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? labels.sending : labels.submit}
          </Button>
        </div>
      </form>
    </section>
  );
}
