import { createFileRoute } from "@tanstack/react-router";
import { BadgeCheck, ClipboardList, ShieldCheck, Store } from "lucide-react";
import { LeadForm } from "@/components/site/LeadForm";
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
      "Do not include passwords, private keys, seed phrases, identity-document numbers or bank credentials. Never pay an application fee. Seller approval, public listings, multi-vendor checkout and payouts remain disabled until their controls are implemented and verified.",
    formTitle: "Seller application form",
    formIntro:
      "In the message field, describe your business name, country, product or service categories, sample catalogue or public website, indicative prices, fulfilment method and customer-support contact. Share only information you are comfortable sending for review.",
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
      "N'incluez aucun mot de passe, clé privée, phrase de récupération, numéro de document d'identité ou identifiant bancaire. Aucun frais de candidature ne doit être payé. L'approbation, les boutiques publiques, le paiement multi-vendeurs et les versements restent désactivés jusqu'à validation des contrôles.",
    formTitle: "Formulaire de candidature vendeur",
    formIntro:
      "Dans le message, indiquez le nom de l'entreprise, le pays, les catégories, un catalogue ou site public, les prix indicatifs, le mode de livraison et le contact d'assistance. Ne partagez que les informations que vous acceptez de soumettre.",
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
      "Ntushyiremo ijambo ry'ibanga, private key, seed phrase, nimero z'ibyangombwa cyangwa amakuru ya konti ya banki. Ntuzishyure amafaranga yo gusaba kwinjira. Kwemerera abacuruzi, amaduka agaragara, kwishyura abacuruzi benshi no kubishyura biracyafunze kugeza igenzura ry'umutekano rirangiye.",
    formTitle: "Ifishi yo gusaba kuba umucuruzi",
    formIntro:
      "Mu butumwa, sobanura izina ry'ubucuruzi, igihugu, ibyiciro by'ibicuruzwa cyangwa serivisi, urugero rw'ibicuruzwa cyangwa urubuga rusange, ibiciro uteganya, uko uzageza ibicuruzwa ku bakiriya n'aho bazakubonera. Tanga gusa amakuru wemera ko asuzumwa.",
  },
};

function SellerApplicationPage() {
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
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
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
          <LeadForm kind="enquiry" defaultService="seller-onboarding" />
        </div>
      </section>
    </>
  );
}
