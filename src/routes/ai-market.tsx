import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Clapperboard,
  Code2,
  MessageSquareText,
  Search,
  Workflow,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/site/PageHeader";
import { MarketOrderForm } from "@/components/site/MarketOrderForm";
import { MarketPaymentPortal } from "@/components/site/MarketPaymentPortal";
import { MarketQuotePortal } from "@/components/site/MarketQuotePortal";
import { useI18n } from "@/lib/i18n";
import type { Lang } from "@/lib/i18n-dict";
import { pageHead } from "@/lib/seo";
import { whatsappLink } from "@/lib/contact";

type Category = "all" | "automation" | "content" | "web";
type Copy = {
  title: string;
  summary: string;
  includes: string[];
  availability: string;
};
type ServiceId =
  "ai-chatbot" | "sales-automation" | "content-package" | "business-website" | "whatsapp-workflow";
type Service = {
  id: ServiceId;
  category: Exclude<Category, "all">;
  icon: typeof Bot;
  copy: Record<Lang, Copy>;
};
const categories: Record<Lang, { id: Category; label: string }[]> = {
  en: [
    { id: "all", label: "All services" },
    { id: "automation", label: "AI & automation" },
    { id: "content", label: "Content & marketing" },
    { id: "web", label: "Websites & software" },
  ],
  fr: [
    { id: "all", label: "Tous les services" },
    { id: "automation", label: "IA et automatisation" },
    { id: "content", label: "Contenu et marketing" },
    { id: "web", label: "Sites web et logiciels" },
  ],
  rw: [
    { id: "all", label: "Serivisi zose" },
    { id: "automation", label: "AI no gutangiza imirimo" },
    { id: "content", label: "Ibirimo no kwamamaza" },
    { id: "web", label: "Imbuga na porogaramu" },
  ],
};
const ui = {
  en: {
    title: "AI Marketplace",
    subtitle:
      "A curated marketplace to discover digital services and request offers from Rwanda AI Sales Agency. Compare what each offer includes before you commit.",
    eyebrow: "Built in Rwanda · Serving global customers",
    hero: "Find practical digital services for your next step.",
    intro:
      "The marketplace is launching with agency-managed offers. Prospective sellers can submit an application for Admin review; approval, public seller storefronts, live inventory and automatic multi-seller checkout are not enabled. Orders begin with an enquiry, scope review and written quotation.",
    brief: "Describe your project",
    pricing: "View agency pricing",
    seller: "Apply to become a seller",
    search: "Search services",
    request: "Request this service",
    whatsapp: "Chat on WhatsApp",
    empty: "No services match that search. Try another term or category.",
    steps: [
      "Enquire",
      "Tell us about your goals and requirements.",
      "Agree the scope",
      "We review deliverables, timeline and pricing with you.",
      "Confirm securely",
      "Payment is requested only after the scope and terms are agreed.",
    ],
    note: "Availability and delivery dates are confirmed individually. Seller onboarding, independent storefronts and automatic multi-vendor checkout will be introduced only after the required review and payment controls are ready. No business results are guaranteed.",
  },
  fr: {
    title: "Place de marché IA",
    subtitle:
      "Une place de marché organisée pour découvrir des services numériques et demander des offres à Rwanda AI Sales Agency. Comparez le contenu de chaque offre avant de vous engager.",
    eyebrow: "Créé au Rwanda · Au service du monde",
    hero: "Trouvez des services numériques adaptés à votre prochaine étape.",
    intro:
      "La place de marché démarre avec des offres gérées par l'agence. Les vendeurs potentiels peuvent soumettre une candidature pour examen par l'administrateur; l'approbation, les vitrines publiques, le stock en direct et le paiement multi-vendeurs ne sont pas activés. Chaque commande commence par une demande, l'examen du périmètre et un devis écrit.",
    brief: "Décrire votre projet",
    pricing: "Voir les tarifs",
    seller: "Proposer une candidature vendeur",
    search: "Rechercher un service",
    request: "Demander ce service",
    whatsapp: "Discuter sur WhatsApp",
    empty: "Aucun service ne correspond. Essayez un autre terme ou une autre catégorie.",
    steps: [
      "Demande",
      "Expliquez vos objectifs et vos besoins.",
      "Définir le périmètre",
      "Nous examinons les livrables, le calendrier et le prix avec vous.",
      "Confirmer en sécurité",
      "Le paiement est demandé uniquement après accord sur le périmètre et les conditions.",
    ],
    note: "La disponibilité et les délais sont confirmés individuellement. L'inscription des vendeurs, les vitrines indépendantes et le paiement multi-vendeurs seront activés après validation des contrôles et paiements requis. Aucun résultat commercial n'est garanti.",
  },
  rw: {
    title: "AI Marketplace",
    subtitle:
      "Isoko rihuza serivisi z'ikoranabuhanga n'abazikeneye. Reba ibyo buri serivisi ikubiyemo, hanyuma usabe igiciro n'ibisobanuro mbere yo kwemeza.",
    eyebrow: "Byubakiwe mu Rwanda · Bikorerwa isi yose",
    hero: "Hitamo serivisi z'ikoranabuhanga zagufasha gutera imbere.",
    intro:
      "AI Marketplace itangirana na serivisi zicungwa n'ikigo. Abifuza kuba abacuruzi bashobora kohereza ubusabe bugasuzumwa na Admin; kwemererwa, amaduka agaragara ku mugaragaro, stock ihinduka ako kanya no kwishyura abacuruzi benshi icyarimwe ntibirafungurwa. Buri order itangirana n'ubusabe, kumvikana ku byo izakubiyemo no guhabwa inyandiko y'igiciro.",
    brief: "Sobanura umushinga wawe",
    pricing: "Reba ibiciro",
    seller: "Saba kuba umucuruzi",
    search: "Shakisha serivisi",
    request: "Saba iyi serivisi",
    whatsapp: "Vugana natwe kuri WhatsApp",
    empty: "Nta serivisi ihuye n'ibyo washakishije. Gerageza andi magambo cyangwa icyiciro.",
    steps: [
      "Saba serivisi",
      "Tumenyeshe intego zawe n'ibyo ukeneye.",
      "Mumvikane ku byo izakubiyemo",
      "Dusuzumane ibyo tuzatanga, igihe n'igiciro.",
      "Emeza mu mutekano",
      "Kwishyura bisabwa ari uko mwumvikanye ku byo serivisi ikubiyemo n'amabwiriza yayo.",
    ],
    note: "Igihe serivisi izatangirwa n'uko izatangwa byemezwa kuri buri mukiriya. Kwiyandikisha kw'abacuruzi, amaduka yabo bwite no kwishyura abacuruzi benshi bizafungurwa nyuma yo kugenzura umutekano n'uburyo bwo kwishyura. Nta nyungu y'ubucuruzi isezeranywa.",
  },
} satisfies Record<Lang, Record<string, string | string[]>>;

const services: Service[] = [
  {
    id: "ai-chatbot",
    category: "automation",
    icon: Bot,
    copy: {
      en: {
        title: "AI customer-support assistant",
        summary:
          "A helpful assistant for common customer questions, service information and enquiry capture.",
        includes: [
          "Use-case and FAQ discovery",
          "Conversation flow and tone setup",
          "Website integration scope and handover",
        ],
        availability: "Custom project enquiry",
      },
      fr: {
        title: "Assistant IA de service client",
        summary:
          "Un assistant pour les questions fréquentes, les informations sur les services et la collecte des demandes.",
        includes: [
          "Analyse des besoins et FAQ",
          "Configuration du dialogue et du ton",
          "Périmètre d'intégration au site et transfert",
        ],
        availability: "Demande de projet sur mesure",
      },
      rw: {
        title: "Umufasha wa AI wita ku bakiriya",
        summary:
          "Umufasha usubiza ibibazo bikunze kubazwa, agatanga amakuru ya serivisi kandi akakira ubusabe.",
        includes: [
          "Kumenya ibyo abakiriya bakenera n'ibibazo byabo",
          "Gutegura ibiganiro n'uburyo bwo gusubiza",
          "Gutegura uko ahuzwa n'urubuga no kumushyikiriza",
        ],
        availability: "Ubusabe bw'umushinga wihariye",
      },
    },
  },
  {
    id: "sales-automation",
    category: "automation",
    icon: Workflow,
    copy: {
      en: {
        title: "Lead capture and sales automation",
        summary:
          "Organise incoming enquiries and create consistent follow-up workflows for your sales team.",
        includes: [
          "Lead journey mapping",
          "Form and notification workflow",
          "Follow-up and handover plan",
        ],
        availability: "Custom project enquiry",
      },
      fr: {
        title: "Collecte de prospects et automatisation commerciale",
        summary: "Organisez les demandes entrantes et les relances de votre équipe commerciale.",
        includes: [
          "Cartographie du parcours prospect",
          "Formulaire et notifications",
          "Plan de relance et de transfert",
        ],
        availability: "Demande de projet sur mesure",
      },
      rw: {
        title: "Kwakira abakiriya no koroshya igurisha",
        summary: "Tegura ubusabe bw'abakiriya kandi ushyireho uburyo buhoraho bwo kubakurikirana.",
        includes: [
          "Gushushanya inzira umukiriya anyuramo",
          "Ifishi n'ubutumwa bwo kumenyesha",
          "Gahunda yo gukurikirana abakiriya no kubashyikiriza abakozi",
        ],
        availability: "Ubusabe bw'umushinga wihariye",
      },
    },
  },
  {
    id: "content-package",
    category: "content",
    icon: Clapperboard,
    copy: {
      en: {
        title: "AI-assisted content package",
        summary:
          "Prepare clear marketing content for your products, services and digital campaigns.",
        includes: [
          "Social post and ad copy drafts",
          "Product descriptions and campaign ideas",
          "Review and editing handover",
        ],
        availability: "Custom service enquiry",
      },
      fr: {
        title: "Pack de contenu assisté par IA",
        summary:
          "Préparez du contenu marketing clair pour vos produits, services et campagnes numériques.",
        includes: [
          "Brouillons de publications et publicités",
          "Descriptions de produits et idées de campagne",
          "Révision et remise des contenus",
        ],
        availability: "Demande de service sur mesure",
      },
      rw: {
        title: "Gahunda yo gukora ibirimo hifashishijwe AI",
        summary: "Tegura ubutumwa bwo kwamamaza ibicuruzwa, serivisi n'ibikorwa byo kuri internet.",
        includes: [
          "Inyandiko zo gushyira ku mbuga nkoranyambaga n'amatangazo",
          "Ibisobanuro by'ibicuruzwa n'ibitekerezo byo kwamamaza",
          "Gusuzuma no kugushyikiriza ibirimo byatunganyijwe",
        ],
        availability: "Ubusabe bwa serivisi yihariye",
      },
    },
  },
  {
    id: "business-website",
    category: "web",
    icon: Code2,
    copy: {
      en: {
        title: "Business website or landing page",
        summary:
          "A mobile-friendly online presence designed to explain your offer and help customers contact you.",
        includes: [
          "Page and content structure",
          "Responsive website implementation scope",
          "Contact and enquiry flow",
        ],
        availability: "Scoped project enquiry",
      },
      fr: {
        title: "Site web professionnel ou page d'accueil",
        summary:
          "Une présence en ligne adaptée au mobile pour présenter votre offre et faciliter le contact.",
        includes: [
          "Structure des pages et du contenu",
          "Périmètre de réalisation responsive",
          "Parcours de contact et de demande",
        ],
        availability: "Demande de projet avec périmètre défini",
      },
      rw: {
        title: "Urubuga rw'ubucuruzi cyangwa page yamamaza",
        summary:
          "Urubuga rukora neza kuri telefone rugaragaza ibyo utanga kandi rugafasha abakiriya kukugeraho.",
        includes: [
          "Imiterere y'impapuro n'ibirimo",
          "Gukora urubuga ruhuza na telefone n'ibindi bikoresho",
          "Uburyo bwo kukwandikira no kohereza ubusabe",
        ],
        availability: "Ubusabe bw'umushinga ufite ibyo mwumvikanyeho",
      },
    },
  },
  {
    id: "whatsapp-workflow",
    category: "automation",
    icon: MessageSquareText,
    copy: {
      en: {
        title: "WhatsApp Business workflow planning",
        summary:
          "Plan a practical WhatsApp customer journey, from first message to a clear next step.",
        includes: [
          "Customer journey and opt-in requirements",
          "Message template planning",
          "Provider and compliance checklist",
        ],
        availability: "Planning enquiry; provider activation subject to approval",
      },
      fr: {
        title: "Planification des flux WhatsApp Business",
        summary: "Planifiez le parcours client WhatsApp, du premier message à l'étape suivante.",
        includes: [
          "Parcours client et consentement requis",
          "Planification des modèles de messages",
          "Liste de contrôle du fournisseur et conformité",
        ],
        availability: "Demande de planification; activation soumise à approbation",
      },
      rw: {
        title: "Gutegura imikorere ya WhatsApp Business",
        summary:
          "Tegura uko umukiriya azajya akoresha WhatsApp kuva ku butumwa bwa mbere kugeza ku ntambwe ikurikiraho.",
        includes: [
          "Inzira umukiriya anyuramo n'uburyo bwo kwemera ubutumwa",
          "Gutegura inyandiko z'ubutumwa",
          "Igenzura ry'utanga serivisi n'amabwiriza agenga ikoreshwa",
        ],
        availability: "Ubusabe bwo gutegura; gufungura serivisi bisaba kwemererwa",
      },
    },
  },
];

export const Route = createFileRoute("/ai-market")({
  head: () =>
    pageHead(
      "AI Market | Digital Services from Rwanda",
      "Explore AI automation, content marketing, WhatsApp workflow planning and website services from Rwanda AI Sales Agency.",
      { path: "/ai-market" },
    ),
  component: AIMarketPage,
});

function AIMarketPage() {
  const { lang } = useI18n();
  const copy = ui[lang];
  const [category, setCategory] = useState<Category>("all");
  const [search, setSearch] = useState("");
  const marketStructuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": "https://rwanda-ai-sales-agency.vercel.app/ai-market#webpage",
        url: "https://rwanda-ai-sales-agency.vercel.app/ai-market",
        name: copy.title,
        description: copy.subtitle,
        inLanguage: lang,
        breadcrumb: {
          "@id": "https://rwanda-ai-sales-agency.vercel.app/ai-market#breadcrumb",
        },
        mainEntity: { "@id": "https://rwanda-ai-sales-agency.vercel.app/ai-market#services" },
      },
      {
        "@type": "BreadcrumbList",
        "@id": "https://rwanda-ai-sales-agency.vercel.app/ai-market#breadcrumb",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: "https://rwanda-ai-sales-agency.vercel.app/",
          },
          {
            "@type": "ListItem",
            position: 2,
            name: copy.title,
            item: "https://rwanda-ai-sales-agency.vercel.app/ai-market",
          },
        ],
      },
      {
        "@type": "ItemList",
        "@id": "https://rwanda-ai-sales-agency.vercel.app/ai-market#services",
        name: copy.title,
        itemListElement: services.map((service, index) => ({
          "@type": "ListItem",
          position: index + 1,
          item: {
            "@type": "Service",
            name: service.copy[lang].title,
            description: service.copy[lang].summary,
            serviceType: service.category,
            provider: {
              "@type": "Organization",
              name: "Rwanda AI Sales Agency",
              url: "https://rwanda-ai-sales-agency.vercel.app/",
            },
            areaServed: [
              { "@type": "Country", name: "Rwanda" },
              { "@type": "Place", name: "Worldwide" },
            ],
            availableLanguage: ["English", "French", "Kinyarwanda"],
          },
        })),
      },
    ],
  };

  const visibleServices = useMemo(() => {
    const term = search.trim().toLocaleLowerCase(lang);
    return services.filter((service) => {
      const text = service.copy[lang];
      return (
        (category === "all" || service.category === category) &&
        (!term ||
          [text.title, text.summary, ...text.includes]
            .join(" ")
            .toLocaleLowerCase(lang)
            .includes(term))
      );
    });
  }, [category, lang, search]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(marketStructuredData) }}
      />
      <PageHeader title={copy.title} subtitle={copy.subtitle} />
      <section className="mx-auto max-w-6xl px-4 py-10">
        <div className="rounded-3xl border border-primary/25 bg-primary/5 p-6 sm:p-8">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">
            {copy.eyebrow}
          </p>
          <h2 className="mt-3 max-w-3xl text-3xl font-bold sm:text-4xl">{copy.hero}</h2>
          <p className="mt-4 max-w-2xl text-muted-foreground">{copy.intro}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild>
              <Link to="/brief">
                {copy.brief} <ArrowRight className="ml-2 size-4" />
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/pricing">{copy.pricing}</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/ai-market/sell">{copy.seller}</Link>
            </Button>
          </div>
        </div>
        <div className="mt-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-2" role="group" aria-label={copy.title}>
            {categories[lang].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setCategory(item.id)}
                aria-pressed={category === item.id}
                className={`rounded-full border px-4 py-2 text-sm font-medium transition-colors ${category === item.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground"}`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <label className="relative block w-full md:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={copy.search}
              aria-label={copy.search}
              className="h-10 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
        </div>
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {visibleServices.map((service) => {
            const Icon = service.icon;
            const text = service.copy[lang];
            return (
              <article
                key={service.id}
                className="flex flex-col rounded-2xl border border-border bg-card p-6"
              >
                <div className="flex items-start gap-3">
                  <span className="rounded-xl bg-primary/10 p-3 text-primary">
                    <Icon className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-lg font-semibold">{text.title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{text.summary}</p>
                  </div>
                </div>
                <ul className="mt-5 flex-1 space-y-2 text-sm">
                  {text.includes.map((item) => (
                    <li key={item} className="flex gap-2">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                      {item}
                    </li>
                  ))}
                </ul>
                <div className="mt-5 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-xs text-muted-foreground">{text.availability}</span>
                  <div className="flex flex-wrap gap-2">
                    <Button asChild size="sm">
                      <Link
                        to="/contact"
                        search={{
                          service: (
                            {
                              "ai-chatbot": "chatbot",
                              "sales-automation": "automation",
                              "content-package": "content",
                              "business-website": "other",
                              "whatsapp-workflow": "whatsapp",
                            } as const
                          )[service.id],
                        }}
                      >
                        {copy.request} <ArrowRight className="ml-2 size-4" />
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <a
                        href={whatsappLink(
                          lang === "rw"
                            ? `Muraho, nshaka kumenya byinshi kuri serivisi ya ${text.title}. Mwampa ibisobanuro n'igiciro?`
                            : lang === "fr"
                              ? `Bonjour, je souhaite en savoir plus sur le service ${text.title}. Pouvez-vous m'envoyer les détails et un devis ?`
                              : `Hello, I am interested in ${text.title}. Please share the details and a quotation.`,
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {copy.whatsapp}
                      </a>
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        {visibleServices.length === 0 && (
          <p className="mt-8 rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            {copy.empty}
          </p>
        )}
        <MarketOrderForm
          options={services.map((service) => ({
            value: service.id,
            label: service.copy[lang].title,
          }))}
        />
        <MarketQuotePortal />
        <MarketPaymentPortal />
        <div className="mt-10 grid gap-4 rounded-2xl border border-border bg-muted/30 p-6 sm:grid-cols-3">
          {[0, 2, 4].map((index) => (
            <div key={index}>
              <p className="font-semibold">{copy.steps[index]}</p>
              <p className="mt-1 text-sm text-muted-foreground">{copy.steps[index + 1]}</p>
            </div>
          ))}
        </div>
        <p className="mt-5 text-xs text-muted-foreground">{copy.note}</p>
      </section>
    </>
  );
}
