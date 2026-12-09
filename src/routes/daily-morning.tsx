import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpRight,
  Bot,
  BriefcaseBusiness,
  CalendarDays,
  Coins,
  ExternalLink,
  Globe2,
  Landmark,
  Newspaper,
  Radio,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { PageHeader } from "@/components/site/PageHeader";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/seo";
import { supabase } from "@/integrations/supabase/client";

const sourceGroups = [
  {
    title: "Rwanda — amakuru n'ubuyobozi",
    icon: Landmark,
    sources: [
      { name: "Rwanda Government", url: "https://www.gov.rw/" },
      { name: "Rwanda Broadcasting Agency", url: "https://www.rba.co.rw/" },
      { name: "National Institute of Statistics of Rwanda", url: "https://www.statistics.gov.rw/" },
      { name: "National Bank of Rwanda", url: "https://www.bnr.rw/" },
    ],
  },
  {
    title: "Africa & World",
    icon: Globe2,
    sources: [
      { name: "Reuters World", url: "https://www.reuters.com/world/" },
      { name: "BBC News Africa", url: "https://www.bbc.com/news/world/africa" },
      { name: "Africanews", url: "https://www.africanews.com/" },
      { name: "Al Jazeera", url: "https://www.aljazeera.com/" },
    ],
  },
  {
    title: "Business & Economy",
    icon: BriefcaseBusiness,
    sources: [
      { name: "Rwanda Development Board", url: "https://rdb.rw/" },
      { name: "Rwanda Stock Exchange", url: "https://www.rse.rw/" },
      { name: "World Bank — Rwanda", url: "https://www.worldbank.org/en/country/rwanda" },
      { name: "IMF — Rwanda", url: "https://www.imf.org/en/Countries/RWA" },
    ],
  },
  {
    title: "AI & Technology",
    icon: Bot,
    sources: [
      { name: "Google AI", url: "https://blog.google/technology/ai/" },
      { name: "OpenAI News", url: "https://openai.com/news/" },
      { name: "TechCrunch AI", url: "https://techcrunch.com/category/artificial-intelligence/" },
      { name: "MIT Technology Review", url: "https://www.technologyreview.com/" },
    ],
  },
  {
    title: "Crypto & Digital Assets",
    icon: Coins,
    sources: [
      { name: "CoinDesk", url: "https://www.coindesk.com/" },
      { name: "Cointelegraph", url: "https://cointelegraph.com/" },
      { name: "CoinGecko Markets", url: "https://www.coingecko.com/" },
      { name: "Binance Research", url: "https://research.binance.com/" },
    ],
  },
];

const editions = [
  {
    title: "Amakuru y'u Rwanda",
    description:
      "Politiki rusange, serivisi za Leta, ubuzima, uburezi, ibikorwa remezo n'ibyemezo bigira ingaruka ku baturage.",
    icon: Landmark,
  },
  {
    title: "Africa & World",
    description:
      "Amakuru mpuzamahanga y'ingenzi, umutekano, ubukungu, dipolomasi n'ibibera muri Afurika.",
    icon: Globe2,
  },
  {
    title: "Business & Economy",
    description: "Ubucuruzi, imari, imirimo, amasoko, amahirwe y'ishoramari n'amakuru y'ibigo.",
    icon: BriefcaseBusiness,
  },
  {
    title: "AI & Technology",
    description:
      "Ibigezweho muri AI, software, telefoni, internet, cybersecurity n'ibikoresho by'akazi.",
    icon: Bot,
  },
  {
    title: "Crypto & Digital Assets",
    description:
      "Isoko rya crypto, amategeko, umutekano wa wallets, scams n'ibikorwa byemejwe n'amasoko yizewe.",
    icon: Coins,
  },
];

type Headline = {
  title: string;
  url: string;
  publisher: string;
  publishedAt: string | null;
  language: string | null;
  sourceCountry: string | null;
  category: string;
};
type HeadlinesResponse = {
  ok: boolean;
  provider?: string;
  updatedAt: string | null;
  articles: Headline[];
  error?: string;
};
const categoryLabels: Record<string, string> = {
  rwanda: "Rwanda",
  business: "Business & Economy",
  ai: "AI & Technology",
  crypto: "Crypto",
  africa: "Africa & World",
};

function LiveHeadlines() {
  const query = useQuery<HeadlinesResponse>({
    queryKey: ["daily-morning-headlines"],
    queryFn: async () => {
      const response = await fetch("/api/daily-morning");
      const result = (await response.json()) as HeadlinesResponse;
      if (!response.ok || !result.ok)
        throw new Error(result.error || "News is temporarily unavailable.");
      return result;
    },
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
  const articles = query.data?.articles ?? [];
  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            Live news feed
          </p>
          <h2 className="mt-1 text-2xl font-bold">Amakuru mashya yo mu masaha 24 ashize</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Inkuru zituruka ku masoko akurikiranwa na GDELT; fungura inkuru ku rubuga rwayitangaje
            kugira ngo uyisome yose.
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => void query.refetch()}
          disabled={query.isFetching}
        >
          <RefreshCw className={"mr-2 size-4 " + (query.isFetching ? "animate-spin" : "")} />{" "}
          Vugurura
        </Button>
      </div>
      {query.isPending ? (
        <div className="rounded-2xl border bg-card p-8 text-center text-sm text-muted-foreground">
          Turimo gukusanya amakuru mashya…
        </div>
      ) : null}
      {query.isError ? (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-6">
          <p className="font-semibold">Amakuru ntaraboneka.</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {query.error instanceof Error ? query.error.message : "Gerageza kongera kuvugurura."}
          </p>
        </div>
      ) : null}
      {query.data && articles.length === 0 ? (
        <div className="rounded-2xl border bg-card p-6 text-sm text-muted-foreground">
          Nta nkuru zihuye n'ibyiciro byatoranyijwe muri iki gihe. Gerageza kongera kuvugurura
          nyuma.
        </div>
      ) : null}
      {articles.length > 0 ? (
        <div className="grid gap-3 md:grid-cols-2">
          {articles.map((article) => (
            <article key={article.url} className="rounded-2xl border border-border bg-card p-5">
              <div
              className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"
            >
                <span className="rounded-full bg-primary/10 px-2.5 py-1 font-semibold text-primary">
                  {categoryLabels[article.category] ?? "News"}
                </span>
                <span>{article.publisher}</span>
                {article.publishedAt ? (
                  <time dateTime={article.publishedAt}>
                    {new Intl.DateTimeFormat("rw-RW", {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: "Africa/Kigali",
                    }).format(new Date(article.publishedAt))}
                  </time>
                ) : null}
              </div>
              <h3 className="mt-3 font-semibold leading-6">{article.title}</h3>
              <a
                href={article.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
              >
                Soma inkuru <ExternalLink className="size-3.5" />
              </a>
            </article>
          ))}
        </div>
      ) : null}
      {query.data?.updatedAt ? (
        <p className="text-xs text-muted-foreground">
          Byavuguruwe:{" "}
          {new Intl.DateTimeFormat("rw-RW", {
            dateStyle: "medium",
            timeStyle: "short",
            timeZone: "Africa/Kigali",
          }).format(new Date(query.data.updatedAt))}{" "}
          · Data: GDELT Project DOC 2.0.
        </p>
      ) : null}
    </section>
  );
}

function PublishedEditions() {
  // Public RLS exposes published editions only; drafts remain private to Admin.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabase as any;
  const query = useQuery({
    queryKey: ["daily-morning-published-editions"],
    queryFn: async () => {
      const { data, error } = await db
        .from("daily_morning_editions")
        .select("id, edition_date, language, title, summary, content")
        .eq("status", "published")
        .order("edition_date", { ascending: false })
        .limit(12);
      if (error) throw error;
      return (data ?? []) as Array<{
        id: string;
        edition_date: string;
        language: string;
        title: string;
        summary: string | null;
        content: { body?: string } | null;
      }>;
    },
    staleTime: 60_000,
  });
  if (query.isPending) {
    return (
      <p className="text-sm text-muted-foreground">
        Turimo kureba editions zatangajwe…
      </p>
    );
  }
  if (query.isError || !query.data?.length) return null;
  return (
    <section className="space-y-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-primary">
          Official editions
        </p>
        <h2 className="mt-1 text-2xl font-bold">
          Rwanda Daily Morning — editions zatangajwe
        </h2>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {query.data.map((edition) => (
          <article
            key={edition.id}
            className="rounded-2xl border border-border bg-card p-5"
          >
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span>{edition.edition_date}</span>
              <span>·</span>
              <span>{edition.language.toUpperCase()}</span>
            </div>
            <h3 className="mt-2 font-semibold">{edition.title}</h3>
            {edition.summary ? (
              <p className="mt-2 text-sm text-muted-foreground">
                {edition.summary}
              </p>
            ) : null}
            {edition.content?.body ? (
              <p className="mt-3 whitespace-pre-wrap text-sm leading-6">
                {edition.content.body}
              </p>
            ) : null}
          </article>
        ))}
      </div>
    </section>
  );
}

function DailyMorningPage() {
  const today = new Intl.DateTimeFormat("rw-RW", {
    dateStyle: "full",
    timeZone: "Africa/Kigali",
  }).format(new Date());

  return (
    <>
      <PageHeader
        title="Rwanda Daily Morning"
        subtitle="Amakuru yizewe yo mu Rwanda, muri Afurika no ku isi — ahurijwe hamwe n'ubucuruzi, AI, ikoranabuhanga na crypto."
      />
      <main className="mx-auto max-w-6xl space-y-10 px-4 py-10">
        <section className="overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-primary/10 via-card to-card p-6 sm:p-10">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
            <CalendarDays className="size-4" /> Rwanda Daily Morning Edition
            <span className="rounded-full border border-border bg-background px-3 py-1 normal-case tracking-normal text-muted-foreground">
              Africa/Kigali
            </span>
          </div>
          <h2 className="mt-4 text-2xl font-bold sm:text-4xl">
            Tangirana n'amakuru y'ingenzi y'umunsi.
          </h2>
          <p className="mt-3 text-sm text-muted-foreground">{today}</p>
          <p className="mt-4 max-w-3xl text-muted-foreground">
            Iki ni ikibaho cy'amakuru ahurijwe hamwe. Amakuru azajya ashyirwamo itariki, isoko ryayo
            n'aho wayasomera; ntituzajya dukeka amakuru cyangwa ngo twerekane ibihuha nk'ukuri.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild>
              <a
                href="https://wa.me/?text=Reba%20Rwanda%20Daily%20Morning"
                target="_blank"
                rel="noreferrer"
              >
                Sangiza kuri WhatsApp <Radio className="ml-2 size-4" />
              </a>
            </Button>
            <Button asChild variant="outline">
              <a href="#sources">
                Reba amasoko y'amakuru <ArrowUpRight className="ml-2 size-4" />
              </a>
            </Button>
          </div>
        </section>

        <PublishedEditions />

        <LiveHeadlines />

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {editions.map((edition) => {
            const Icon = edition.icon;
            return (
              <article key={edition.title} className="rounded-2xl border border-border bg-card p-5">
                <span className="inline-flex rounded-xl bg-primary/10 p-3 text-primary">
                  <Icon className="size-5" />
                </span>
                <h3 className="mt-4 font-semibold">{edition.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {edition.description}
                </p>
              </article>
            );
          })}
        </section>

        <section className="grid gap-5 lg:grid-cols-[1fr_0.8fr]">
          <article className="rounded-2xl border border-border bg-card p-6">
            <div className="flex items-center gap-2">
              <Newspaper className="size-5 text-primary" />
              <h2 className="text-xl font-bold">Uko buri gitondo kizajya gitegurwa</h2>
            </div>
            <ol className="mt-5 space-y-4 text-sm">
              {[
                [
                  "Gukusanya amakuru",
                  "Gusoma amasoko yemewe n'ibitangazamakuru byizewe, hakarebwa igihe inkuru yasohokeye.",
                ],
                [
                  "Kugenzura",
                  "Kugereranya inkuru n'andi masoko; gutandukanya amakuru yemejwe, ibitekerezo n'ibitaragenzurwa.",
                ],
                [
                  "Gusesengura",
                  "Gusobanura icyo inkuru ivuze ku Rwanda, ku bucuruzi, ku ikoranabuhanga no ku baturage.",
                ],
                [
                  "Gukwirakwiza",
                  "Gutegura edition y'urubuga na WhatsApp mu Kinyarwanda, hakabaho n'incamake mu Cyongereza.",
                ],
              ].map(([title, description], index) => (
                <li key={title} className="flex gap-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                    {index + 1}
                  </span>
                  <div>
                    <p className="font-semibold">{title}</p>
                    <p className="mt-1 text-muted-foreground">{description}</p>
                  </div>
                </li>
              ))}
            </ol>
          </article>
          <aside className="rounded-2xl border border-border bg-card p-6">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-5 text-primary" />
              <h2 className="text-xl font-bold">Amategeko yo kwizerwa</h2>
            </div>
            <ul className="mt-5 space-y-3 text-sm text-muted-foreground">
              <li>• Buri nkuru igomba kugira isoko n'itariki.</li>
              <li>• Nta nkuru y'impimbano cyangwa imibare idafite gihamya.</li>
              <li>
                • Crypto: nta masezerano y'inyungu cyangwa kwemeza ko umushinga wishyura utabanje
                kugenzurwa.
              </li>
              <li>• Inkuru zihinduka zizajya zigaragazwa ko zavuguruwe.</li>
              <li>• Amakuru yihutirwa azajya agenzurwa mbere yo kuyakwirakwiza.</li>
            </ul>
          </aside>
        </section>

        <section id="sources" className="space-y-5">
          <div>
            <h2 className="text-2xl font-bold">Amasoko y'ibanze yo gukurikirana</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Aya ni amahuza y'amasoko yo kugenzura amakuru. Kuba ari hano ntibivuze ko inkuru nshya
              zamaze gukusanywa cyangwa kwemezwa.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {sourceGroups.map((group) => {
              const Icon = group.icon;
              return (
                <article key={group.title} className="rounded-2xl border border-border bg-card p-5">
                  <h3 className="flex items-center gap-2 font-semibold">
                    <Icon className="size-5 text-primary" />
                    {group.title}
                  </h3>
                  <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                    {group.sources.map((source) => (
                      <li key={source.url}>
                        <a
                          className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
                          href={source.url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {source.name}
                          <ArrowUpRight className="size-3.5" />
                        </a>
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-primary/20 bg-primary/5 p-6">
          <div className="flex items-center gap-2">
            <Sparkles className="size-5 text-primary" />
            <h2 className="font-bold">Icyiciro gikurikiraho: automatic daily edition</h2>
          </div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Ubu uru rubuga rufite live headlines feed ikoresha GDELT DOC 2.0, ifite cache kugira ngo
            igabanye requests kandi irinde rate limits. Icyiciro gikurikira ni kubika edition muri
            database, gukora scheduled editorial digest buri gitondo, no guhuza WhatsApp Business
            Cloud API nyuma yo gushyiraho opt-in, templates na credentials mu mutekano.
          </p>
          <p className="mt-3 text-xs text-muted-foreground">
            Rwanda Daily Morning ni amakuru n'uburezi rusange, si inama z'ishoramari, ubuvuzi
            cyangwa amategeko.
          </p>
        </section>
      </main>
    </>
  );
}

export const Route = createFileRoute("/daily-morning")({
  head: () =>
    pageHead(
      "Rwanda Daily Morning — Rwanda, Africa, Business, AI & Crypto",
      "A daily news and intelligence briefing covering Rwanda, Africa, world affairs, business, AI, technology and crypto, with source links and verification standards.",
      { path: "/daily-morning" },
    ),
  component: DailyMorningPage,
});
