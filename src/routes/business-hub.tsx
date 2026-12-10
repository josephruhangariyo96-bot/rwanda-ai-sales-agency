import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Bot, CheckCircle2, Clapperboard, Code2, Globe2, Workflow } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/site/PageHeader";
import { LeadForm } from "@/components/site/LeadForm";
import { pageHead } from "@/lib/seo";
import { useI18n } from "@/lib/i18n";
import type { Lang } from "@/lib/i18n-dict";

const offers = [
  {
    icon: Workflow,
    title: "AI automation and business agents",
    description:
      "Automate repetitive customer and sales work so your team can respond faster and follow up consistently.",
    items: [
      "WhatsApp and website enquiry workflows",
      "Lead capture and follow-up automation",
      "Customer-support assistant planning",
    ],
    status: "Available as a custom service",
    requestService: "automation",
  },
  {
    icon: Clapperboard,
    title: "AI content and video marketing",
    description:
      "Create practical marketing assets for products, services and campaigns across digital channels.",
    items: [
      "Social media content packages",
      "Short-form video scripts and concepts",
      "Campaign copy and product descriptions",
    ],
    status: "Available as a custom service",
    requestService: "content",
  },
  {
    icon: Code2,
    title: "Websites and business applications",
    description:
      "Build mobile-friendly websites and focused web applications that help customers discover and contact your business.",
    items: [
      "Business websites and landing pages",
      "Booking, enquiry and catalogue experiences",
      "Prototype and MVP planning",
    ],
    status: "Available as a scoped project",
    requestService: "other",
  },
  {
    icon: Bot,
    title: "AI tools and SaaS products",
    description:
      "Turn repeated business needs into focused software products, starting with a validated use case.",
    items: [
      "Workflow and feature discovery",
      "Prototype and MVP development",
      "Usage, support and cost planning",
    ],
    status: "Roadmap — built after customer validation",
  },
  {
    icon: Globe2,
    title: "Global digital services network",
    description:
      "A future service marketplace connecting international customers with vetted digital delivery partners.",
    items: [
      "Partner onboarding and quality standards",
      "Service catalogue and project matching",
      "Transparent delivery and support process",
    ],
    status: "Roadmap — not yet open for marketplace orders",
  },
];

const pageCopy: Record<
  Lang,
  {
    title: string;
    subtitle: string;
    eyebrow: string;
    hero: string;
    intro: string;
    brief: string;
    services: string;
    asideTitle: string;
    aside: string;
    oneSite: string;
    leads: string;
    validate: string;
    deliver: string;
    deliverIntro: string;
    requestService: string;
  }
> = {
  en: {
    title: "AI Africa Business Hub",
    subtitle:
      "A global-facing business growth hub from Rwanda AI Sales Agency — combining practical AI services, digital marketing and software delivery.",
    eyebrow: "Built in Rwanda. Serving the world.",
    hero: "Make your business easier to find, serve and grow.",
    intro:
      "We help small and growing businesses use automation, content and practical software to improve customer experience and sales operations.",
    brief: "Tell us about your project",
    services: "Explore existing services",
    asideTitle: "One connected business",
    aside:
      "AI Africa Business Hub is an expansion of Rwanda AI Sales Agency, not a separate website or duplicate customer system.",
    oneSite: "One website and customer enquiry flow",
    leads: "Existing leads and accounts remain in place",
    validate: "Services first; software products follow validated demand",
    deliver: "What the hub delivers",
    deliverIntro:
      "Start with services customers can buy now. Build larger products only after real demand and delivery costs are understood.",
    requestService: "Request this service",
  },
  fr: {
    title: "Pôle commercial IA Afrique",
    subtitle:
      "Un pôle de croissance tourné vers le monde, proposé par Rwanda AI Sales Agency : services IA, marketing numérique et développement logiciel.",
    eyebrow: "Créé au Rwanda. Au service du monde.",
    hero: "Aidez votre entreprise à être trouvée, à mieux servir et à se développer.",
    intro:
      "Nous aidons les petites entreprises et les entreprises en croissance à utiliser l'automatisation, le contenu et des logiciels pratiques pour améliorer l'expérience client et les ventes.",
    brief: "Présenter votre projet",
    services: "Voir les services disponibles",
    asideTitle: "Une seule entreprise connectée",
    aside:
      "AI Africa Business Hub est une extension de Rwanda AI Sales Agency, et non un site ou un système client séparé.",
    oneSite: "Un seul site et un seul parcours de demande",
    leads: "Les prospects et comptes existants sont conservés",
    validate: "Les services d'abord; les logiciels suivent une demande validée",
    deliver: "Ce que propose le pôle",
    deliverIntro:
      "Commencez par les services disponibles. Les produits plus importants seront développés après validation de la demande et des coûts.",
    requestService: "Demander ce service",
  },
  rw: {
    title: "AI Africa Business Hub",
    subtitle:
      "Ihuriro ry'iterambere ry'ubucuruzi rya Rwanda AI Sales Agency rikorera ku rwego mpuzamahanga, rihuza serivisi za AI, kwamamaza kuri internet no gukora porogaramu.",
    eyebrow: "Byubakiwe mu Rwanda. Bikorerwa isi yose.",
    hero: "Fasha ubucuruzi bwawe kumenyekana, kwita ku bakiriya no gutera imbere.",
    intro:
      "Dufasha ubucuruzi buto n'uburi gukura gukoresha automation, ibirimo n'ikoranabuhanga mu kunoza serivisi ku bakiriya no kugurisha.",
    brief: "Tumenyeshe umushinga wawe",
    services: "Reba serivisi zisanzwe",
    asideTitle: "Ubucuruzi bumwe buhujwe",
    aside:
      "AI Africa Business Hub ni igice cyagutse cya Rwanda AI Sales Agency; si urubuga cyangwa sisitemu y'abakiriya byigenga.",
    oneSite: "Urubuga rumwe n'uburyo bumwe bwo kwakira ubusabe",
    leads: "Ubusabe n'konti bisanzwe birakomeza gukoreshwa",
    validate: "Tubanza serivisi; porogaramu nshya zikurikira ibyifuzo byemejwe",
    deliver: "Ibyo iri huriro ritanga",
    deliverIntro:
      "Tangira kuri serivisi zishobora kugurwa ubu. Ibicuruzwa binini bya porogaramu bizubakwa ari uko ibyifuzo n'ikiguzi cyo kubitanga bimaze gusuzumwa.",
    requestService: "Saba iyi serivisi",
  },
};

const promotionCopy: Record<
  Lang,
  {
    eyebrow: string;
    title: string;
    intro: string;
    cards: { title: string; description: string; audience: string }[];
    plans: { name: string; detail: string }[];
    requestTitle: string;
    requestIntro: string;
    safeguards: string;
    quoteNote: string;
  }
> = {
  en: {
    eyebrow: "Business promotion and advertising",
    title: "Get your business, products, services or event in front of more customers.",
    intro: "We accept promotion enquiries from shops, restaurants, service providers, professionals, creators, event organisers, NGOs and other legitimate activities. Tell us who you want to reach and where; the team will prepare a written campaign scope and quotation.",
    cards: [
      { title: "Business visibility", description: "Business profile, verified contact details, service-area presentation and a promotional landing-page brief.", audience: "For shops, restaurants, salons, tourism, transport and local services." },
      { title: "Product, service and event campaigns", description: "Promotional copy, product showcases, social posts, short-video scripts and event announcements.", audience: "For products, professionals, courses, launches, events and community initiatives." },
      { title: "Customer acquisition", description: "Campaign planning for suitable channels, enquiry capture, follow-up workflows and simple performance reporting.", audience: "Possible channels: Facebook, Instagram, TikTok, Google Search, WhatsApp and email." },
    ],
    plans: [
      { name: "Visibility Starter", detail: "Business profile review, one campaign brief and a starter set of promotional copy." },
      { name: "Growth Campaign", detail: "Multi-channel campaign plan, content set, enquiry path and agreed reporting." },
      { name: "Managed Promotion", detail: "Ongoing campaign coordination, content refreshes and monthly performance review." },
    ],
    requestTitle: "Request a promotion campaign",
    requestIntro: "Include your business or activity, target customers, location, preferred channels, campaign dates and approximate budget. We review each request before accepting payment or publishing an advertisement.",
    safeguards: "Ad spend, platform subscriptions, production costs and taxes are itemised separately in the written quotation. No reach, leads, sales or profit are guaranteed. Paid placements are never published without admin approval and proof that the advertiser is authorised to promote the offer.",
    quoteNote: "Custom quotation after scope review",
  },
  fr: {
    eyebrow: "Promotion des entreprises et publicité",
    title: "Faites connaître votre entreprise, vos produits, vos services ou vos événements.",
    intro: "Nous recevons les demandes de promotion des commerces, restaurants, prestataires, professionnels, créateurs, organisateurs d'événements, ONG et autres activités légitimes. Précisez votre public et votre zone; notre équipe préparera un périmètre de campagne et un devis écrits.",
    cards: [
      { title: "Visibilité de l'entreprise", description: "Profil d'entreprise, coordonnées vérifiées, zone de service et présentation d'une page promotionnelle.", audience: "Pour les commerces, restaurants, salons, activités touristiques, transports et services locaux." },
      { title: "Campagnes de produits, services et événements", description: "Textes promotionnels, présentations de produits, publications sociales, scripts vidéo courts et annonces.", audience: "Pour les produits, professionnels, formations, lancements, événements et initiatives communautaires." },
      { title: "Acquisition de clients", description: "Planification des canaux, collecte des demandes, suivi et rapports simples sur les résultats.", audience: "Canaux possibles : Facebook, Instagram, TikTok, Google Search, WhatsApp et e-mail." },
    ],
    plans: [
      { name: "Visibilité Essentielle", detail: "Évaluation du profil, un brief de campagne et un premier ensemble de textes promotionnels." },
      { name: "Campagne Croissance", detail: "Plan multicanal, contenus, parcours de demande et rapports convenus." },
      { name: "Promotion Gérée", detail: "Coordination continue, actualisation des contenus et bilan mensuel." },
    ],
    requestTitle: "Demander une campagne promotionnelle",
    requestIntro: "Indiquez votre activité, votre public cible, votre lieu, les canaux souhaités, les dates et votre budget approximatif. Chaque demande est examinée avant tout paiement ou publication.",
    safeguards: "Les dépenses publicitaires, abonnements, coûts de production et taxes sont détaillés séparément dans le devis. Aucun volume de visibilité, prospect, vente ou bénéfice n'est garanti. Toute publicité payante exige l'approbation de l'administration et la preuve du droit de promouvoir l'offre.",
    quoteNote: "Devis personnalisé après examen du projet",
  },
  rw: {
    eyebrow: "Kwamamaza ubucuruzi no kwamamaza",
    title: "Menyesha abantu benshi ubucuruzi, ibicuruzwa, serivisi cyangwa ibirori byawe.",
    intro: "Twakira ubusabe bwo kwamamaza buturutse ku maduka, restaurants, abatanga serivisi, abanyamwuga, abakora ibihangano, abategura ibirori, imiryango itegamiye kuri Leta n'ibindi bikorwa byemewe. Tumenyeshe abo ushaka kugeraho n'aho bari; ikipe izagutegurira inyandiko igaragaza ibyo tuzakora n'ikiguzi.",
    cards: [
      { title: "Kumenyekanisha ubucuruzi", description: "Umwirondoro w'ubucuruzi, amakuru y'itumanaho yagenzuwe, aho serivisi zitangirwa n'igitekerezo cy'urupapuro rwo kwamamaza.", audience: "Ku maduka, restaurants, salons, ubukerarugendo, ubwikorezi na serivisi zo mu karere." },
      { title: "Kwamamaza ibicuruzwa, serivisi n'ibirori", description: "Amagambo yo kwamamaza, kwerekana ibicuruzwa, ubutumwa ku mbuga nkoranyambaga, inyandiko za videwo ngufi n'amatangazo y'ibirori.", audience: "Ku bicuruzwa, abanyamwuga, amahugurwa, ibikorwa bishya, ibirori n'imishinga rusange." },
      { title: "Kureshya abakiriya", description: "Gahunda y'imbuga zo kwamamaza, kwakira ubusabe, gukurikirana abakiriya no gutanga raporo y'ibanze.", audience: "Imbuga zishoboka: Facebook, Instagram, TikTok, Google Search, WhatsApp na email." },
    ],
    plans: [
      { name: "Gutangira Kumenyekana", detail: "Gusuzuma umwirondoro w'ubucuruzi, gutegura gahunda imwe n'amagambo y'ibanze yo kwamamaza." },
      { name: "Kwamamaza Iterambere", detail: "Gahunda yo kwamamaza ku mbuga zitandukanye, ibirimo, uburyo bwo kwakira ubusabe na raporo zumvikanyweho." },
      { name: "Kwamamaza Ducunga", detail: "Guhuza ibikorwa byo kwamamaza, kuvugurura ibirimo no gusuzuma umusaruro buri kwezi." },
    ],
    requestTitle: "Saba gahunda yo kwamamaza",
    requestIntro: "Vuga ubucuruzi cyangwa igikorwa cyawe, abakiriya ugamije, aho uherereye, imbuga wifuza gukoresha, amatariki n'ingengo y'imari. Dusuzuma ubusabe mbere yo kwakira ubwishyu cyangwa gushyira hanze itangazo.",
    safeguards: "Amafaranga yo kwamamaza ku mbuga, subscriptions, ikiguzi cyo gukora ibirimo n'imisoro bigaragazwa ukwabyo mu nyandiko y'ikiguzi. Nta mubare w'abazabona itangazo, abakiriya, igurisha cyangwa inyungu twizeza. Itangazo ryishyuwe ntirisohoka hatabanje kwemezwa na Admin no kugenzura ko usaba yemerewe kwamamaza icyo gikorwa.",
    quoteNote: "Ikiguzi cyihariye nyuma yo gusuzuma ibyo usaba",
  },
};

function BusinessHubPage() {
  const { lang } = useI18n();
  const t = pageCopy[lang];
  const ecosystem = ({
    en: {
      eyebrow: "One connected platform",
      title: "Explore the Rwanda AI Sales Agency ecosystem",
      intro: "Every initiative is a connected module of one platform, using one account system and one team review process.",
      modules: [
        ["AI Market", "Discover agency-managed digital services and submit seller applications for Admin review.", "Explore AI Market", "/ai-market"],
        ["AI World Studio", "Prepare marketing copy, translations, campaign ideas and video scripts with AI.", "Open the Studio", "/ai-world-studio"],
        ["Crypto Harvest Hub", "Explore crypto education and opportunity information without promised returns.", "Explore Crypto Hub", "/crypto-harvest-hub"],
        ["Jobs & Careers", "Share your skills and career interests for review by the agency team.", "View career enquiries", "/jobs-careers"],
        ["Rwanda Daily Morning", "Read published editions and verified information from the daily news module.", "Read Daily Morning", "/daily-morning"],
      ],
      ctaTitle: "Have a business problem we can help solve?",
      ctaIntro: "Share your goals, budget range and timeline. We will review the brief and respond with a practical scope before any work begins.",
      briefAction: "Start a project brief",
      contactAction: "Contact the team",
    },
    fr: {
      eyebrow: "Une seule plateforme connectée",
      title: "Découvrez l'écosystème Rwanda AI Sales Agency",
      intro: "Chaque initiative est un module connecté à une seule plateforme, avec un compte unique et un processus commun d'examen par l'équipe.",
      modules: [
        ["AI Market", "Découvrez les services numériques de l'agence et soumettez une candidature vendeur à l'examen de l'administration.", "Découvrir AI Market", "/ai-market"],
        ["AI World Studio", "Préparez des textes marketing, traductions, idées de campagnes et scripts vidéo avec l'IA.", "Ouvrir Studio", "/ai-world-studio"],
        ["Crypto Harvest Hub", "Consultez des informations éducatives sur les cryptos sans promesse de rendement.", "Découvrir Crypto Hub", "/crypto-harvest-hub"],
        ["Emplois et carrières", "Présentez vos compétences et intérêts professionnels à l'équipe.", "Voir les demandes", "/jobs-careers"],
        ["Rwanda Daily Morning", "Lisez les éditions publiées et les informations vérifiées du module d'actualité.", "Lire Daily Morning", "/daily-morning"],
      ],
      ctaTitle: "Un défi commercial à résoudre ?",
      ctaIntro: "Présentez vos objectifs, votre budget indicatif et votre calendrier. Nous examinerons votre demande et proposerons un périmètre réaliste avant tout travail.",
      briefAction: "Décrire votre projet",
      contactAction: "Contacter l'équipe",
    },
    rw: {
      eyebrow: "Urubuga rumwe ruhujwe",
      title: "Menya imishinga igize Rwanda AI Sales Agency",
      intro: "Buri mushinga ni igice cy'urubuga rumwe, ukoresha konti imwe n'uburyo bumwe bwo gusuzuma ubusabe n'ikipe.",
      modules: [
        ["AI Market", "Reba serivisi z'ikoranabuhanga kandi wohereze ubusabe bwo kuba umucuruzi busuzumwa n'ubuyobozi.", "Fungura AI Market", "/ai-market"],
        ["AI World Studio", "Tegura ubutumwa bwo kwamamaza, ubusemuzi, ibitekerezo by'amatangazo n'inyandiko za videwo ukoresheje AI.", "Fungura Studio", "/ai-world-studio"],
        ["Crypto Harvest Hub", "Soma amakuru n'inyigisho kuri crypto nta masezerano y'inyungu zihamye.", "Fungura Crypto Hub", "/crypto-harvest-hub"],
        ["Akazi n'umwuga", "Ohereza ubumenyi n'ibyo wifuza mu kazi kugira ngo ikipe ibisuzume.", "Reba ubusabe bw'akazi", "/jobs-careers"],
        ["Rwanda Daily Morning", "Soma amakuru yatangajwe n'ibice byagenzuwe bya serivisi y'amakuru.", "Soma Daily Morning", "/daily-morning"],
      ],
      ctaTitle: "Ufite ikibazo cy'ubucuruzi twagufasha gukemura?",
      ctaIntro: "Tumenyeshe intego zawe, ingengo y'imari n'igihe wifuza. Tuzasuzuma ubusabe bwawe kandi tugusubize uko twabikora mbere yo gutangira akazi.",
      briefAction: "Tanga ibisobanuro by'umushinga",
      contactAction: "Vugana n'ikipe",
    },
  } as const)[lang];
  return (
    <>
      <PageHeader title={t.title} subtitle={t.subtitle} />

      <section className="mx-auto grid max-w-6xl gap-8 px-4 py-12 lg:grid-cols-[1.4fr_0.6fr]">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
            {t.eyebrow}
          </p>
          <h2 className="mt-4 max-w-3xl text-3xl font-bold leading-tight sm:text-5xl">{t.hero}</h2>
          <p className="mt-5 max-w-2xl text-lg text-muted-foreground">{t.intro}</p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" className="bg-gradient-brand">
              <Link to="/brief">
                {t.brief} <ArrowRight className="ml-2 size-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/services">{t.services}</Link>
            </Button>
          </div>
        </div>

        <aside className="rounded-3xl border border-border bg-card p-6">
          <h3 className="text-lg font-semibold">{t.asideTitle}</h3>
          <p className="mt-2 text-sm text-muted-foreground">{t.aside}</p>
          <ul className="mt-5 space-y-3 text-sm">
            {[t.oneSite, t.leads, t.validate].map((item) => (
              <li key={item} className="flex gap-2">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                {item}
              </li>
            ))}
          </ul>
        </aside>
      </section>

      <section className="border-y border-border bg-card/40">
        <div className="mx-auto max-w-6xl px-4 py-14">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold sm:text-3xl">{t.deliver}</h2>
            <p className="mt-3 text-muted-foreground">{t.deliverIntro}</p>
          </div>
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {offers.map((offer) => {
              const Icon = offer.icon;
              return (
                <article
                  key={offer.title}
                  className="rounded-2xl border border-border bg-background p-6"
                >
                  <div className="flex items-center gap-3">
                    <span className="rounded-xl bg-primary/10 p-3 text-primary">
                      <Icon className="size-6" />
                    </span>
                    <h3 className="text-lg font-semibold">{offer.title}</h3>
                  </div>
                  <p className="mt-4 text-sm text-muted-foreground">{offer.description}</p>
                  <ul className="mt-4 space-y-2 text-sm">
                    {offer.items.map((item) => (
                      <li key={item} className="flex gap-2">
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                        {item}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-5 border-t border-border pt-4 text-xs font-semibold text-primary">
                    {offer.status}
                  </p>
                  {offer.requestService && (
                    <Button asChild className="mt-4 w-full" variant="outline">
                      <Link to="/contact" search={{ service: offer.requestService }}>
                        {t.requestService} <ArrowRight className="ml-2 size-4" />
                      </Link>
                    </Button>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section id="business-promotion" className="border-y border-border bg-card/40">
        <div className="mx-auto max-w-6xl px-4 py-14">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
              {promotionCopy[lang].eyebrow}
            </p>
            <h2 className="mt-3 text-2xl font-bold sm:text-3xl">{promotionCopy[lang].title}</h2>
            <p className="mt-3 text-muted-foreground">{promotionCopy[lang].intro}</p>
          </div>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {promotionCopy[lang].cards.map((item) => (
              <article key={item.title} className="rounded-2xl border border-border bg-background p-6">
                <h3 className="font-semibold">{item.title}</h3>
                <p className="mt-3 text-sm text-muted-foreground">{item.description}</p>
                <p className="mt-3 text-xs leading-5 text-primary">{item.audience}</p>
              </article>
            ))}
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {promotionCopy[lang].plans.map((plan) => (
              <article key={plan.name} className="rounded-2xl border bg-card p-5">
                <h3 className="font-semibold">{plan.name}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{plan.detail}</p>
                <p className="mt-3 text-xs font-medium">{promotionCopy[lang].quoteNote}</p>
              </article>
            ))}
          </div>
          <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_1.1fr]">
            <div className="space-y-3">
              <h3 className="text-xl font-bold">{promotionCopy[lang].requestTitle}</h3>
              <p className="text-sm leading-6 text-muted-foreground">{promotionCopy[lang].requestIntro}</p>
              <p className="text-xs leading-5 text-muted-foreground">{promotionCopy[lang].safeguards}</p>
            </div>
            <LeadForm kind="enquiry" defaultService="marketing" />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
            {ecosystem.eyebrow}
          </p>
          <h2 className="mt-3 text-2xl font-bold sm:text-3xl">{ecosystem.title}</h2>
          <p className="mt-3 text-muted-foreground">{ecosystem.intro}</p>
        </div>
        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ecosystem.modules.map(([title, description, action, to]) => (
            <article key={to} className="rounded-2xl border border-border bg-card p-5">
              <h3 className="font-semibold">{title}</h3>
              <p className="mt-2 min-h-12 text-sm leading-6 text-muted-foreground">{description}</p>
              <Button asChild variant="outline" className="mt-4 w-full">
                <Link to={to}>{action} <ArrowRight className="ml-2 size-4" /></Link>
              </Button>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14">
        <div className="rounded-3xl bg-gradient-brand p-8 text-primary-foreground sm:p-12">
          <h2 className="text-2xl font-bold sm:text-3xl">
            {ecosystem.ctaTitle}
          </h2>
          <p className="mt-3 max-w-2xl opacity-90">
            Share your goals, budget range and timeline. We will review the brief and respond with a
            practical scope before any work begins.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" variant="secondary">
              <Link to="/brief">{ecosystem.briefAction}</Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10"
            >
              <Link to="/contact">{ecosystem.contactAction}</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}

export const Route = createFileRoute("/business-hub")({
  head: () =>
    pageHead(
      "AI Africa Business Hub",
      "AI automation, digital marketing, websites and software services for businesses in Rwanda, across Africa and worldwide.",
      { path: "/business-hub" },
    ),
  component: BusinessHubPage,
});
