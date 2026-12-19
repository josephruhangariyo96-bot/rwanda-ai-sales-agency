import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import type { SupabaseClient } from "@supabase/supabase-js";
import { BadgeCheck, ClipboardList, ShieldCheck, Store } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/site/PageHeader";
import { useI18n } from "@/lib/i18n";
import type { Lang } from "@/lib/i18n-dict";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/ai-market/sell")({
  head: () =>
    pageHead(
      "Seller application | AI Market",
      "Apply to list your business or digital products in the Rwanda AI Sales Agency marketplace. Applications are reviewed before any seller account or listing is enabled.",
      { path: "/ai-market/sell" },
    ),
  component: SellerApplicationPage,
});

const copy: Record<
  Lang,
  {
    title: string;
    subtitle: string;
    intro: string;
    stepsTitle: string;
    steps: { title: string; description: string }[];
    safetyTitle: string;
    safety: string;
    formTitle: string;
    formIntro: string;
  }
> = {
  en: {
    title: "Apply to become an AI Market seller",
    subtitle: "Tell us about your business and the products or services you would like to offer.",
    intro:
      "This application enters the agency's existing lead and CRM review process. It does not create a seller account, publish a storefront or accept customer payments automatically.",
    stepsTitle: "What happens next",
    steps: [
      {
        title: "Application received",
        description: "Your details are recorded as a seller enquiry for the team to review.",
      },
      {
        title: "Manual review",
        description:
          "The team may contact you to clarify your business, catalogue, fulfilment and support arrangements.",
      },
      {
        title: "Listing decision",
        description:
          "If approved, the team will explain the next onboarding steps. No listing or sales are guaranteed.",
      },
    ],
    safetyTitle: "Seller and payment safety",
    safety:
      "Do not include passwords, private keys, seed phrases, identity-document numbers or bank credentials. Never pay an application fee. Admin must approve each seller and product. The platform verifies payment and order completion before recording the 20% platform fee and releasing the 80% seller share. Multi-vendor cart is not enabled.",
    formTitle: "Seller application form",
    formIntro:
      "Complete the dedicated fields below to describe your business and, if available, one sample product or service with its description, indicative price and public image link. This is for admin review only; it does not publish a listing.",
  },
  fr: {
    title: "Devenir vendeur sur AI Market",
    subtitle: "Présentez votre entreprise et les produits ou services que vous souhaitez proposer.",
    intro:
      "Cette candidature rejoint le processus existant de gestion des prospects et d'examen par l'agence. Elle ne crée pas automatiquement de compte vendeur, de boutique publique ou de paiement client.",
    stepsTitle: "Étapes suivantes",
    steps: [
      {
        title: "Candidature reçue",
        description: "Vos informations sont enregistrées comme demande vendeur à examiner.",
      },
      {
        title: "Examen manuel",
        description:
          "L'équipe peut vous contacter pour clarifier votre activité, catalogue, livraison et assistance.",
      },
      {
        title: "Décision",
        description:
          "En cas d'approbation, l'équipe expliquera les prochaines étapes. Aucune vente n'est garantie.",
      },
    ],
    safetyTitle: "Sécurité des vendeurs et paiements",
    safety:
      "N'incluez aucun mot de passe, clé privée, phrase de récupération, numéro de document d'identité ou identifiant bancaire. Aucun frais de candidature ne doit être payé. Chaque vendeur et produit doit être approuvé par l'administrateur. Le paiement est vérifié par la plateforme; la commission de 20 % et la part vendeur de 80 % sont enregistrées après confirmation de la commande. Le panier multi-vendeurs n'est pas activé.",
    formTitle: "Formulaire de candidature vendeur",
    formIntro:
      "Renseignez les champs ci-dessous pour présenter votre activité et, si possible, un exemple de produit ou service avec description, prix indicatif et image publique. Ces informations servent uniquement à l'examen administratif et ne publient pas d'annonce.",
  },
  rw: {
    title: "Saba kuba umucuruzi muri AI Market",
    subtitle: "Tumenyeshe ubucuruzi bwawe n'ibicuruzwa cyangwa serivisi wifuza gutanga.",
    intro:
      "Ubu busabe bujya muri CRM isanzwe y'ikigo kugira ngo busuzumwe. Kohereza ubusabe ntibihita bigukorera konti y'umucuruzi, iduka rigaragara ku mugaragaro cyangwa uburyo bwo kwakira ubwishyu.",
    stepsTitle: "Ibikurikiraho",
    steps: [
      {
        title: "Ubusabe bwakiriwe",
        description: "Amakuru yawe abikwa nk'ubusabe bw'umucuruzi kugira ngo ikipe iyasuzume.",
      },
      {
        title: "Isuzuma ry'umukozi",
        description:
          "Ikipe ishobora kukwandikira isobanuza ubucuruzi, urutonde rw'ibicuruzwa, uburyo bwo kubigeza ku bakiriya na serivisi y'ubufasha.",
      },
      {
        title: "Icyemezo",
        description:
          "Niwemerwa, ikipe izakubwira intambwe zo gukomeza. Nta iduka cyangwa igurisha byizewe mbere y'icyemezo.",
      },
    ],
    safetyTitle: "Umutekano w'abacuruzi n'ubwishyu",
    safety:
      "Ntushyiremo ijambo ry'ibanga, private key, seed phrase, nimero z'ibyangombwa cyangwa amakuru ya konti ya banki. Ntuzishyure amafaranga yo gusaba kwinjira. Admin agomba kubanza kwemeza umucuruzi n'igicuruzwa cye. Urubuga rugenzura ubwishyu n'uko order yarangiye; ni bwo 20% y'urubuga na 80% by'umucuruzi bibarwa. Kugura ku bacuruzi benshi icyarimwe ntibirafungurwa.",
    formTitle: "Ifishi yo gusaba kuba umucuruzi",
    formIntro:
      "Uzuza imyanya iri hasi usobanure ubucuruzi bwawe, kandi niba bishoboka utange urugero rw'igicuruzwa cyangwa serivisi imwe, ibisobanuro byacyo, igiciro n'ifoto iri ku rubuga rusange. Aya makuru asuzumwa na Admin gusa; ntabwo ahita ashyirwa ku isoko.",
  },
};

const db = supabase as unknown as SupabaseClient;

function SellerApplicationPage() {
  const [storeName, setStoreName] = useState("");
  const [description, setDescription] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState("");

  async function submitApplication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setResult("");
    try {
      const { data: authData, error: authError } = await db.auth.getUser();
      if (authError || !authData.user) {
        setResult("Sign in first, then submit your seller application.");
        return;
      }
      const { data: existing, error: lookupError } = await db
        .from("marketplace_sellers")
        .select("id,status")
        .eq("user_id", authData.user.id)
        .maybeSingle();
      if (lookupError) throw lookupError;
      if (existing) {
        setResult(`Your application already exists. Current status: ${existing.status}.`);
        return;
      }
      const slugBase =
        storeName
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 48) || "seller";
      const storeSlug = `${slugBase}-${crypto.randomUUID().slice(0, 8)}`;
      const { error } = await db.from("marketplace_sellers").insert({
        user_id: authData.user.id,
        store_name: storeName.trim(),
        store_slug: storeSlug,
        description: description.trim(),
        contact_email: contactEmail.trim(),
        status: "pending",
      });
      if (error) throw error;
      setResult(
        "Your seller application was submitted successfully. It is pending Admin review; no store or payment checkout is active yet.",
      );
      setStoreName("");
      setDescription("");
    } catch (error) {
      setResult(
        error instanceof Error
          ? error.message
          : "Application could not be submitted. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }
  const { lang } = useI18n();
  const t = copy[lang];

  return (
    <>
      <PageHeader title={t.title} subtitle={t.subtitle} />
      <section className="mx-auto grid max-w-6xl gap-8 px-4 py-10 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <p className="text-muted-foreground">{t.intro}</p>
          <h2 className="mt-7 text-xl font-semibold">{t.stepsTitle}</h2>
          <div className="mt-4 space-y-5">
            {t.steps.map((step, index) => {
              const Icon = [ClipboardList, ShieldCheck, BadgeCheck][index];
              return (
                <div key={step.title} className="flex gap-3">
                  <span
                    className={[
                      "flex size-10 shrink-0 items-center justify-center rounded-xl",
                      "bg-primary/10 text-primary",
                    ].join(" ")}
                  >
                    <Icon className="size-5" />
                  </span>
                  <div>
                    <h3 className="font-semibold">{step.title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{step.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-7 rounded-xl border border-border bg-card p-4">
            <div className="flex items-center gap-2 font-semibold">
              <Store className="size-5 text-primary" />
              {t.safetyTitle}
            </div>
            <p className="mt-2 text-sm text-muted-foreground">{t.safety}</p>
          </div>
        </div>
        <div>
          <h2 className="text-xl font-semibold">{t.formTitle}</h2>
          <p className="mb-4 mt-2 text-sm text-muted-foreground">{t.formIntro}</p>
          <form
            className="space-y-4 rounded-xl border border-border bg-card p-4"
            onSubmit={(event) => void submitApplication(event)}
          >
            <label className="block space-y-1 text-sm font-medium">
              Store or business name
              <input
                className="h-10 w-full rounded-md border bg-background px-3"
                value={storeName}
                onChange={(event) => setStoreName(event.target.value)}
                minLength={2}
                maxLength={120}
                required
              />
            </label>
            <label className="block space-y-1 text-sm font-medium">
              Contact email
              <input
                className="h-10 w-full rounded-md border bg-background px-3"
                type="email"
                value={contactEmail}
                onChange={(event) => setContactEmail(event.target.value)}
                maxLength={254}
                required
              />
            </label>
            <label className="block space-y-1 text-sm font-medium">
              Business and product description
              <textarea
                className="min-h-28 w-full rounded-md border bg-background p-3"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                maxLength={2000}
                required
              />
            </label>
            <button
              className={[
                "inline-flex h-10 items-center justify-center rounded-md",
                "bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50",
              ].join(" ")}
              type="submit"
              disabled={submitting}
            >
              {submitting ? "Submitting…" : "Submit seller application"}
            </button>
            {result ? (
              <p className="text-sm" role="status">
                {result}
              </p>
            ) : null}
          </form>
        </div>
      </section>
    </>
  );
}
