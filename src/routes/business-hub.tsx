import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Bot, CheckCircle2, Clapperboard, Code2, Globe2, Workflow } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/site/PageHeader";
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


const pageCopy: Record<Lang, {
  title: string; subtitle: string; eyebrow: string; hero: string; intro: string;
  brief: string; services: string; connected: string; connectedIntro: string;
  deliver: string; deliverIntro: string; asideTitle: string; aside: string;
  oneSite: string; leads: string; validate: string; ecosystem: string; ecosystemIntro: string; finalTitle: string; finalText: string;
  contact: string; promote: string;
}> = {
  en: {
    title: "AI Africa Business Hub",
    subtitle: "A global-facing business growth hub from Rwanda AI Sales Agency — combining practical AI services, digital marketing and software delivery.",
    eyebrow: "{t.eyebrow}",
    hero: "{t.hero}",
    intro: "{t.intro}",
    brief: "{t.brief}", services: "{t.services}",
    connected: "{t.connected}", connectedIntro: "{t.connectedIntro}",
    oneSite: t.oneSite, leads: t.leads,
    validate: t.validate,
    deliver: "{t.deliver}",
    deliverIntro: "{t.deliverIntro}",
    connected: "{t.connected}",
    connectedIntro: "{t.connectedIntro}",
    finalTitle: "{t.finalTitle}",
    finalText: "{t.finalText}",
    contact: "{t.contact}", promote: "{t.promote}"
  },
  fr: {
    title: "Pôle commercial IA Afrique",
    subtitle: "Un pôle de croissance tourné vers le monde, proposé par Rwanda AI Sales Agency : services IA, marketing numérique et développement logiciel.",
    eyebrow: "Créé au Rwanda. Au service du monde.",
    hero: "Aidez votre entreprise à être trouvée, à mieux servir et à se développer.",
    intro: "Nous aidons les petites entreprises et les entreprises en croissance à utiliser l'automatisation, le contenu et des logiciels pratiques pour améliorer l'expérience client et les ventes.",
    brief: "Présenter votre projet", services: "Voir les services disponibles",
    connected: "Une seule entreprise connectée", connectedIntro: "AI Africa Business Hub est une extension de Rwanda AI Sales Agency, et non un site ou un système client séparé.",
    oneSite: "Un seul site et un seul parcours de demande", leads: "Les prospects et comptes existants sont conservés",
    validate: "Les services d'abord; les logiciels suivent une demande validée",
    deliver: "Ce que propose le pôle",
    deliverIntro: "Commencez par les services disponibles. Les produits plus importants seront développés après validation de la demande et des coûts.",
    connected: "Découvrir l'écosystème Rwanda AI Sales Agency",
    connectedIntro: "Chaque initiative est un module de la même plateforme, avec un compte unique et un processus commun de vérification.",
    finalTitle: "Vous avez un défi commercial à résoudre ?",
    finalText: "Présentez vos objectifs, votre budget indicatif et votre calendrier. Nous examinerons votre demande et proposerons un périmètre avant tout travail.",
    contact: "Contacter l'équipe", promote: "Promouvoir mon entreprise"
  },
  rw: {
    title: "AI Africa Business Hub",
    subtitle: "Ihuriro ry'iterambere ry'ubucuruzi rikorera ku rwego mpuzamahanga rya Rwanda AI Sales Agency, rihuza serivisi za AI, kwamamaza kuri internet no gukora porogaramu.",
    eyebrow: "Byubakiwe mu Rwanda. Bikorerwa isi yose.",
    hero: "Fasha ubucuruzi bwawe kumenyekana, kwita ku bakiriya no gutera imbere.",
    intro: "Dufasha ubucuruzi buto n'uburi gukura gukoresha automation, ibirimo n'ikoranabuhanga mu kunoza serivisi ku bakiriya no kugurisha.",
    brief: "Tumenyeshe umushinga wawe", services: "Reba serivisi zisanzwe",
    connected: "Ubucuruzi bumwe buhujwe", connectedIntro: "AI Africa Business Hub ni igice cyagutse cya Rwanda AI Sales Agency; si urubuga cyangwa sisitemu y'abakiriya byigenga.",
    oneSite: "Urubuga rumwe n'uburyo bumwe bwo kwakira ubusabe", leads: "Ubusabe n'konti bisanzwe birakomeza gukoreshwa",
    validate: "Tubanza serivisi; porogaramu nshya zikurikira ibyifuzo byemejwe",
    deliver: "Ibyo iri huriro ritanga",
    deliverIntro: "Tangira kuri serivisi zishobora kugurwa ubu. Ibicuruzwa binini bya porogaramu bizubakwa ari uko ibyifuzo n'ikiguzi cyo kubitanga bimaze gusuzumwa.",
    connected: "Reba imishinga ihujwe na Rwanda AI Sales Agency",
    connectedIntro: "Buri mushinga ni igice cy'urubuga rumwe, ukoresha konti imwe n'uburyo bumwe bwo gusuzumwa n'ikipe.",
    finalTitle: "Ufite ikibazo cy'ubucuruzi twagufasha gukemura?",
    finalText: "Tumenyeshe intego zawe, ingengo y'imari n'igihe wifuza. Tuzasuzuma ubusabe bwawe kandi twumvikane ku mirimo mbere yo gutangira.",
    contact: "Vugana n'ikipe", promote: "Kwamamaza ubucuruzi bwanjye"
  }
};

function BusinessHubPage() {
  const { lang } = useI18n();
  const t = pageCopy[lang];
  return (
    <>
      <PageHeader
        title={t.title}
        subtitle={t.subtitle}
      />

      <section className="mx-auto grid max-w-6xl gap-8 px-4 py-12 lg:grid-cols-[1.4fr_0.6fr]">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
            Built in Rwanda. Serving the world.
          </p>
          <h2 className="mt-4 max-w-3xl text-3xl font-bold leading-tight sm:text-5xl">
            Make your business easier to find, serve and grow.
          </h2>
          <p className="mt-5 max-w-2xl text-lg text-muted-foreground">
            We help small and growing businesses use automation, content and practical software to
            improve customer experience and sales operations.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" className="bg-gradient-brand">
              <Link to="/brief">
                Tell us about your project <ArrowRight className="ml-2 size-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/services">Explore existing services</Link>
            </Button>
          </div>
        </div>

        <aside className="rounded-3xl border border-border bg-card p-6">
          <h3 className="text-lg font-semibold">One connected business</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            AI Africa Business Hub is an expansion of Rwanda AI Sales Agency, not a separate website
            or duplicate customer system.
          </p>
          <ul className="mt-5 space-y-3 text-sm">
            {[
              "One website and customer enquiry flow",
              "Existing leads and accounts remain in place",
              "Services first; software products follow validated demand",
            ].map((item) => (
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
            <h2 className="text-2xl font-bold sm:text-3xl">What the hub delivers</h2>
            <p className="mt-3 text-muted-foreground">
              Start with services customers can buy now. Build larger products only after real
              demand and delivery costs are understood.
            </p>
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
                        Request this service <ArrowRight className="ml-2 size-4" />
                      </Link>
                    </Button>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="border-y border-border bg-card/40">
        <div className="mx-auto max-w-6xl px-4 py-14">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
              For merchants and growing companies
            </p>
            <h2 className="mt-3 text-2xl font-bold sm:text-3xl">
              Promote your business to customers beyond your local market.
            </h2>
            <p className="mt-3 text-muted-foreground">
              Rwanda AI Sales Agency is building a business-promotion service for merchants who want
              stronger digital visibility in Rwanda, across Africa and internationally. Start with a
              business-growth enquiry; our team will review your goals and propose a suitable
              campaign.
            </p>
          </div>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {[
              {
                title: "Business profile and visibility",
                description:
                  "Prepare a clear, verified business profile with your location, products, contact channels and service areas.",
              },
              {
                title: "Product and service promotion",
                description:
                  "Create campaign-ready descriptions, product showcases and social content for the audiences you want to reach.",
              },
              {
                title: "Lead generation campaigns",
                description:
                  "Plan measurable enquiries and customer follow-up through suitable digital channels, with transparent reporting.",
              },
            ].map((item) => (
              <article
                key={item.title}
                className="rounded-2xl border border-border bg-background p-6"
              >
                <h3 className="font-semibold">{item.title}</h3>
                <p className="mt-3 text-sm text-muted-foreground">{item.description}</p>
              </article>
            ))}
          </div>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" className="bg-gradient-brand">
              <Link to="/contact" search={{ service: "marketing" }}>
                Promote my business <ArrowRight className="ml-2 size-4" />
              </Link>
            </Button>
            <p className="max-w-xl self-center text-xs text-muted-foreground">
              Merchant listings and paid campaign placements are not yet an open self-service
              marketplace. Each business is reviewed before publication, and reach or sales are
              never guaranteed.
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
            One connected platform
          </p>
          <h2 className="mt-3 text-2xl font-bold sm:text-3xl">
            Explore the Rwanda AI Sales Agency ecosystem
          </h2>
          <p className="mt-3 text-muted-foreground">
            Each initiative is a connected module of the same platform, with one account system and
            a single team review process.
          </p>
        </div>
        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              title: "AI Market",
              description:
                "Discover agency-managed digital services and submit seller applications for admin review.",
              to: "/ai-market",
              action: "Explore AI Market",
            },
            {
              title: "AI World Studio",
              description:
                "Prepare marketing copy, translations, campaign ideas and video scripts with AI.",
              to: "/ai-world-studio",
              action: "Open the Studio",
            },
            {
              title: "Crypto Harvest Hub",
              description:
                "Explore reviewed crypto education and opportunity information without promised returns.",
              to: "/crypto-harvest-hub",
              action: "Explore Crypto Hub",
            },
            {
              title: "Jobs & Careers",
              description: "Share your skills and career interests for review by the agency team.",
              to: "/jobs-careers",
              action: "View career enquiries",
            },
            {
              title: "Rwanda Daily Morning",
              description:
                "Read published editions and verified information from the daily news module.",
              to: "/daily-morning",
              action: "Read Daily Morning",
            },
          ].map((module) => (
            <article key={module.to} className="rounded-2xl border border-border bg-card p-5">
              <h3 className="font-semibold">{module.title}</h3>
              <p className="mt-2 min-h-12 text-sm leading-6 text-muted-foreground">
                {module.description}
              </p>
              <Button asChild variant="outline" className="mt-4 w-full">
                <Link to={module.to}>
                  {module.action} <ArrowRight className="ml-2 size-4" />
                </Link>
              </Button>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14">
        <div className="rounded-3xl bg-gradient-brand p-8 text-primary-foreground sm:p-12">
          <h2 className="text-2xl font-bold sm:text-3xl">
            Have a business problem we can help solve?
          </h2>
          <p className="mt-3 max-w-2xl opacity-90">
            Share your goals, budget range and timeline. We will review the brief and respond with a
            practical scope before any work begins.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" variant="secondary">
              <Link to="/brief">Start a project brief</Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10"
            >
              <Link to="/contact">Contact the team</Link>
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
