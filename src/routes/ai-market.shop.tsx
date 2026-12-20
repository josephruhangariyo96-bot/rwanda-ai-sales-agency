import { useEffect, useMemo, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CheckCircle2, ShoppingBag } from "lucide-react";
import { PageHeader } from "@/components/site/PageHeader";
import { Button } from "@/components/ui/button";
import { MarketPaymentPortal } from "@/components/site/MarketPaymentPortal";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";
import { pageHead } from "@/lib/seo";

type Product = {
  id: string;
  title: string;
  description: string;
  price: number;
  currency: "RWF" | "USDT";
  image_url: string | null;
};
type CreatedOrder = {
  ok: boolean;
  order_number: string;
  payment_reference: string;
  amount: number;
  currency: string;
  platform_fee_percent: number;
  seller_share_percent: number;
};

const db = supabase as unknown as SupabaseClient;

export const Route = createFileRoute("/ai-market/shop")({
  head: () =>
    pageHead(
      "Seller stores | AI Market",
      "Browse approved seller products and place orders through the Rwanda AI Sales Agency payment process.",
      { path: "/ai-market/shop" },
    ),
  component: SellerShopPage,
});

function SellerShopPage() {
  const { lang } = useI18n();
  const rw = lang === "rw";
  const fr = lang === "fr";
  const [products, setProducts] = useState<Product[]>([]);
  const [selected, setSelected] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState<CreatedOrder | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [method, setMethod] = useState<"momo" | "crypto">("momo");
  const [consent, setConsent] = useState(false);

  const labels = useMemo(
    () => ({
      title: rw ? "Amaduka y'abacuruzi" : fr ? "Boutiques des vendeurs" : "Seller storefronts",
      intro: rw
        ? "Reba ibicuruzwa by'abacuruzi bemejwe. Ubwishyu bwose bunyura ku rubuga; Admin agenzura gihamya mbere yo kwemeza igurisha."
        : fr
          ? "Découvrez les produits des vendeurs approuvés. Les paiements passent par la plateforme et sont vérifiés avant confirmation."
          : "Browse products from approved sellers. Payments are collected through the platform and verified before an order is confirmed.",
      empty: rw
        ? "Nta bicuruzwa byemejwe birashyirwa ku isoko."
        : fr
          ? "Aucun produit approuvé n'est encore disponible."
          : "No approved products are listed yet.",
      buy: rw ? "Gura ubu" : fr ? "Acheter" : "Buy now",
      quantity: rw ? "Umubare" : fr ? "Quantité" : "Quantity",
      consent: rw
        ? "Nemeye ko amakuru yanjye akoreshwa mu gutunganya iri gurisha kandi nemeye amabwiriza yaryo."
        : fr
          ? "J’accepte l’utilisation de mes informations pour traiter cette commande et ses conditions."
          : "I consent to the use of my details to process this order and agree to its terms.",
      name: rw ? "Amazina yawe" : fr ? "Votre nom" : "Your name",
      email: "Email",
      phone: rw ? "Telefone (si ngombwa)" : fr ? "Téléphone (facultatif)" : "Phone (optional)",
      pay: rw ? "MTN MoMo" : fr ? "MTN MoMo" : "MTN MoMo",
      crypto: "USDT TRC20",
      submit: rw
        ? "Komeza ujye kwishyura"
        : fr
          ? "Continuer vers le paiement"
          : "Continue to payment",
      success: rw
        ? "Order yakiriwe. Bika iyi reference, hanyuma uyishyure ukoresheje uburyo buri hasi."
        : fr
          ? "Commande reçue. Conservez cette référence et procédez au paiement ci-dessous."
          : "Order created. Keep this reference and continue to the payment instructions below.",
      reference: rw ? "Payment reference" : fr ? "Référence de paiement" : "Payment reference",
      fee: rw ? "Urubuga" : fr ? "Commission plateforme" : "Platform fee",
      share: rw ? "Umucuruzi" : fr ? "Part du vendeur" : "Seller share",
      paymentLink: rw
        ? "Fungura urupapuro rwo kwishyura"
        : fr
          ? "Ouvrir le paiement"
          : "Open payment instructions",
      back: rw ? "Subira kuri AI Market" : fr ? "Retour à AI Market" : "Back to AI Market",
    }),
    [rw, fr],
  );

  useEffect(() => {
    let alive = true;
    async function load() {
      setLoading(true);
      setError("");
      const { data, error: productsError } = await db
        .from("marketplace_seller_products")
        .select("id,seller_id,title,description,price,currency,image_url")
        .eq("status", "active")
        .order("created_at", { ascending: false });
      if (productsError) {
        if (alive)
          setError(
            rw
              ? "Ntibyashobotse kubona ibicuruzwa. Ongera ugerageze."
              : "Products could not be loaded. Please try again.",
          );
        if (alive) setLoading(false);
        return;
      }
      const rows = (data ?? []) as Product[];
      if (alive) setProducts(rows);
      if (alive) setLoading(false);
    }
    void load();
    return () => {
      alive = false;
    };
  }, [rw]);

  async function placeOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    setBusy(true);
    setError("");
    setOrder(null);
    try {
      const { data, error: rpcError } = await db.rpc(
        "create_marketplace_seller_product_order" as never,
        {
          p_product_id: selected.id,
          p_customer_name: name.trim(),
          p_customer_email: email.trim(),
          p_customer_phone: phone.trim() || null,
          p_quantity: quantity,
          p_payment_method: method,
          p_customer_consent: consent,
        } as never,
      );
      if (rpcError) throw rpcError;
      const result = data as unknown as CreatedOrder;
      if (!result?.ok || !result.payment_reference) throw new Error("Order could not be created.");
      setOrder(result);
      setSelected(null);
      setConsent(false);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Order could not be created. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title={labels.title} subtitle={labels.intro} />
      <main className="mx-auto max-w-6xl space-y-8 px-4 py-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">{labels.intro}</p>
          <Button asChild variant="outline">
            <Link to="/ai-market">{labels.back}</Link>
          </Button>
        </div>
        {loading ? (
          <p role="status" className="py-10 text-center">
            Loading…
          </p>
        ) : null}
        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-destructive/40 p-3 text-sm text-destructive"
          >
            {error}
          </p>
        ) : null}
        {!loading && products.length === 0 && !error ? (
          <p className="rounded-xl border border-dashed p-10 text-center text-muted-foreground">
            {labels.empty}
          </p>
        ) : null}
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => (
            <article key={product.id} className="overflow-hidden rounded-2xl border bg-card">
              {product.image_url?.startsWith("https://") ? (
                <img
                  src={product.image_url}
                  alt={product.title}
                  loading="lazy"
                  className="h-48 w-full object-cover"
                />
              ) : null}
              <div className="space-y-3 p-5">
                <h2 className="text-lg font-semibold">{product.title}</h2>
                <p className="line-clamp-3 text-sm text-muted-foreground">{product.description}</p>
                <p className="text-xl font-bold tabular-nums">
                  {product.currency} {Number(product.price).toLocaleString()}
                </p>
                <Button
                  className="w-full"
                  onClick={() => {
                    setSelected(product);
                    setOrder(null);
                    setMethod(product.currency === "USDT" ? "crypto" : "momo");
                  }}
                >
                  <ShoppingBag className="mr-2 size-4" />
                  {labels.buy}
                </Button>
              </div>
            </article>
          ))}
        </div>

        {selected ? (
          <section className="rounded-2xl border bg-card p-6">
            <h2 className="text-xl font-semibold">{selected.title}</h2>
            <form onSubmit={placeOrder} className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="grid gap-1 text-sm">
                {labels.name}
                <input
                  required
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-10 rounded-lg border bg-background px-3"
                />
              </label>
              <label className="grid gap-1 text-sm">
                {labels.email}
                <input
                  required
                  type="email"
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-10 rounded-lg border bg-background px-3"
                />
              </label>
              <label className="grid gap-1 text-sm">
                {labels.phone}
                <input
                  maxLength={30}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-10 rounded-lg border bg-background px-3"
                />
              </label>
              <label className="grid gap-1 text-sm">
                {labels.quantity}
                <input
                  required
                  type="number"
                  min={1}
                  max={20}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Math.min(20, Number(e.target.value))))}
                  className="h-10 rounded-lg border bg-background px-3"
                />
              </label>
              <label className="grid gap-1 text-sm">
                Payment method
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value as "momo" | "crypto")}
                  className="h-10 rounded-lg border bg-background px-3"
                >
                  <option value={selected.currency === "USDT" ? "crypto" : "momo"}>
                    {selected.currency === "USDT" ? labels.crypto : labels.pay}
                  </option>
                </select>
              </label>
              <label className="flex items-start gap-2 text-sm sm:col-span-2">
                <input
                  type="checkbox"
                  required
                  checked={consent}
                  onChange={(event) => setConsent(event.target.checked)}
                  className="mt-1"
                />
                <span>{labels.consent}</span>
              </label>
              <p className="text-sm text-muted-foreground sm:col-span-2">
                20% {labels.fee} · 80% {labels.share}. This split is recorded only after payment
                verification and order completion.
              </p>
              <div className="flex flex-wrap gap-3 sm:col-span-2">
                <Button type="submit" disabled={busy || !consent}>
                  {busy ? "…" : labels.submit}
                </Button>
                <Button type="button" variant="outline" onClick={() => setSelected(null)}>
                  Cancel
                </Button>
              </div>
            </form>
          </section>
        ) : null}

        {order ? (
          <section className="space-y-3 rounded-2xl border border-primary/30 bg-primary/5 p-6">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="size-5 text-primary" />
              {labels.success}
            </div>
            <p className="text-sm">
              {labels.reference}: <strong className="font-mono">{order.payment_reference}</strong>
            </p>
            <p className="text-sm">
              {order.currency} {Number(order.amount).toLocaleString()} ·{" "}
              {order.platform_fee_percent}% {labels.fee} · {order.seller_share_percent}%{" "}
              {labels.share}
            </p>
            <Button asChild>
              <Link to="/ai-market" hash="market-payment">
                {labels.paymentLink}
              </Link>
            </Button>
          </section>
        ) : null}
        <MarketPaymentPortal />
        <p className="text-xs text-muted-foreground">
          Seller proceeds are not released until the platform verifies payment and records order
          completion. A payment reference is not proof of payment.
        </p>
      </main>
    </>
  );
}
