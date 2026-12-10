import { createFileRoute } from "@tanstack/react-router";
import { Megaphone, ShieldCheck } from "lucide-react";
import { LeadForm } from "@/components/site/LeadForm";
import { PageHeader } from "@/components/site/PageHeader";
import { useI18n } from "@/lib/i18n";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/advertise")({
  head: () =>
    pageHead(
      "Advertise your online business | Rwanda AI Sales Agency",
      "Request promotion for your online business. Advertising requests are reviewed by the agency owner before publication or spending.",
      { path: "/advertise" },
    ),
  component: Advertise,
});

function Advertise() {
  const { lang } = useI18n();
  const copy = {
    en: {
      title: "Advertise your online business",
      subtitle: [
        "Submit your business and campaign details for review. No advert is",
        "published and no budget is spent until the agency owner approves the request.",
      ].join(" "),
      hint: [
        "In the project brief, include your business website or public link, the",
        "product or service you want to promote, your target audience, preferred",
        "channels (Facebook, Instagram, TikTok, YouTube, Google, WhatsApp),",
        "campaign dates and your proposed advertising budget.",
      ].join(" "),
      safety: [
        "Every request is reviewed. Scams, misleading claims, prohibited products",
        "and unverifiable promotions are rejected. Approval is not guaranteed.",
      ].join(" "),
    },
    fr: {
      title: "Faites la publicité de votre entreprise en ligne",
      subtitle: [
        "Envoyez les informations de votre entreprise et de votre campagne pour",
        "examen. Aucune annonce n'est publiée et aucun budget n'est dépensé sans",
        "l'approbation du propriétaire de l'agence.",
      ].join(" "),
      hint: [
        "Dans le brief, indiquez le site web ou lien public, le produit ou service",
        "à promouvoir, le public cible, les canaux souhaités, les dates et le budget",
        "proposé.",
      ].join(" "),
      safety: [
        "Chaque demande est examinée. Les arnaques, affirmations trompeuses,",
        "produits interdits et promotions invérifiables sont refusés.",
        "L'approbation n'est pas garantie.",
      ].join(" "),
    },
    rw: {
      title: "Saba kwamamaza business yawe yo kuri internet",
      subtitle: [
        "Ohereza amakuru ya business yawe n'ibyo wifuza kwamamaza kugira ngo",
        "bisuzumwe. Nta tangazo rizajya hanze kandi nta mafaranga azakoreshwa",
        "utabyemereje.",
      ].join(" "),
      hint: [
        "Mu bisobanuro by'umushinga, shyiramo urubuga cyangwa link ya business",
        "yawe, igicuruzwa cyangwa serivisi ushaka kwamamaza, abakiriya ugamije,",
        "aho ushaka kwamamaza (Facebook, Instagram, TikTok, YouTube, Google",
        "cyangwa WhatsApp), igihe ubukangurambaga buzamara n'ingengo y'imari",
        "uteganya.",
      ].join(" "),
      safety: [
        "Buri busabe burasuzumwa. Uburiganya, amakuru ayobya, ibicuruzwa",
        "bibujijwe n'amatangazo adashobora kugenzurwa ntibyemerwa.",
        "Kwemererwa ntibihita byemezwa.",
      ].join(" "),
    },
  }[lang];

  return (
    <>
      <PageHeader title={copy.title} subtitle={copy.subtitle} />
      <main
        className="mx-auto grid max-w-6xl gap-6 px-4 py-10 lg:grid-cols-[0.9fr_1.1fr]"
      >
        <aside
          className="h-fit space-y-4 rounded-2xl border border-primary/30 bg-card p-5"
        >
          <Megaphone className="size-7 text-primary" aria-hidden="true" />
          <h2 className="font-semibold">{copy.title}</h2>
          <p className="text-sm text-muted-foreground">{copy.hint}</p>
          <div className="flex items-start gap-2 border-t pt-4">
            <ShieldCheck
              className="mt-0.5 size-5 shrink-0 text-primary"
              aria-hidden="true"
            />
            <p className="text-sm text-muted-foreground">{copy.safety}</p>
          </div>
        </aside>
        <LeadForm kind="brief" defaultService="marketing" />
      </main>
    </>
  );
}
