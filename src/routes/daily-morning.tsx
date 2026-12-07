import { createFileRoute } from "@tanstack/react-router";
import { ArrowUpRight, Bot, BriefcaseBusiness, CalendarDays, Coins, Globe2, Landmark, Newspaper, Radio, ShieldCheck, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/site/PageHeader";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/seo";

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
  { title: "Amakuru y'u Rwanda", description: "Politiki rusange, serivisi za Leta, ubuzima, uburezi, ibikorwa remezo n'ibyemezo bigira ingaruka ku baturage.", icon: Landmark },
  { title: "Africa & World", description: "Amakuru mpuzamahanga y'ingenzi, umutekano, ubukungu, dipolomasi n'ibibera muri Afurika.", icon: Globe2 },
  { title: "Business & Economy", description: "Ubucuruzi, imari, imirimo, amasoko, amahirwe y'ishoramari n'amakuru y'ibigo.", icon: BriefcaseBusiness },
  { title: "AI & Technology", description: "Ibigezweho muri AI, software, telefoni, internet, cybersecurity n'ibikoresho by'akazi.", icon: Bot },
  { title: "Crypto & Digital Assets", description: "Isoko rya crypto, amategeko, umutekano wa wallets, scams n'ibikorwa byemejwe n'amasoko yizewe.", icon: Coins },
];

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
            <span className="rounded-full border border-border bg-background px-3 py-1 normal-case tracking-normal text-muted-foreground">Africa/Kigali</span>
          </div>
          <h2 className="mt-4 text-2xl font-bold sm:text-4xl">Tangirana n'amakuru y'ingenzi y'umunsi.</h2>
          <p className="mt-3 text-sm text-muted-foreground">{today}</p>
          <p className="mt-4 max-w-3xl text-muted-foreground">
            Iki ni ikibaho cy'amakuru ahurijwe hamwe. Amakuru azajya ashyirwamo itariki, isoko ryayo n'aho wayasomera; ntituzajya dukeka amakuru cyangwa ngo twerekane ibihuha nk'ukuri.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild><a href="https://wa.me/?text=Ndifuza%20kwakira%20Rwanda%20Daily%20Morning" target="_blank" rel="noreferrer">Saba amakuru kuri WhatsApp <Radio className="ml-2 size-4" /></a></Button>
            <Button asChild variant="outline"><a href="#sources">Reba amasoko y'amakuru <ArrowUpRight className="ml-2 size-4" /></a></Button>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {editions.map((edition) => {
            const Icon = edition.icon;
            return (
              <article key={edition.title} className="rounded-2xl border border-border bg-card p-5">
                <span className="inline-flex rounded-xl bg-primary/10 p-3 text-primary"><Icon className="size-5" /></span>
                <h3 className="mt-4 font-semibold">{edition.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{edition.description}</p>
              </article>
            );
          })}
        </section>

        <section className="grid gap-5 lg:grid-cols-[1fr_0.8fr]">
          <article className="rounded-2xl border border-border bg-card p-6">
            <div className="flex items-center gap-2"><Newspaper className="size-5 text-primary" /><h2 className="text-xl font-bold">Uko buri gitondo kizajya gitegurwa</h2></div>
            <ol className="mt-5 space-y-4 text-sm">
              {[
                ["Gukusanya amakuru", "Gusoma amasoko yemewe n'ibitangazamakuru byizewe, hakarebwa igihe inkuru yasohokeye."],
                ["Kugenzura", "Kugereranya inkuru n'andi masoko; gutandukanya amakuru yemejwe, ibitekerezo n'ibitaragenzurwa."],
                ["Gusesengura", "Gusobanura icyo inkuru ivuze ku Rwanda, ku bucuruzi, ku ikoranabuhanga no ku baturage."],
                ["Gukwirakwiza", "Gutegura edition y'urubuga na WhatsApp mu Kinyarwanda, hakabaho n'incamake mu Cyongereza."],
              ].map(([title, description], index) => (
                <li key={title} className="flex gap-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">{index + 1}</span>
                  <div><p className="font-semibold">{title}</p><p className="mt-1 text-muted-foreground">{description}</p></div>
                </li>
              ))}
            </ol>
          </article>
          <aside className="rounded-2xl border border-border bg-card p-6">
            <div className="flex items-center gap-2"><ShieldCheck className="size-5 text-primary" /><h2 className="text-xl font-bold">Amategeko yo kwizerwa</h2></div>
            <ul className="mt-5 space-y-3 text-sm text-muted-foreground">
              <li>• Buri nkuru igomba kugira isoko n'itariki.</li>
              <li>• Nta nkuru y'impimbano cyangwa imibare idafite gihamya.</li>
              <li>• Crypto: nta masezerano y'inyungu cyangwa kwemeza ko umushinga wishyura utabanje kugenzurwa.</li>
              <li>• Inkuru zihinduka zizajya zigaragazwa ko zavuguruwe.</li>
              <li>• Amakuru yihutirwa azajya agenzurwa mbere yo kuyakwirakwiza.</li>
            </ul>
          </aside>
        </section>

        <section id="sources" className="space-y-5">
          <div><h2 className="text-2xl font-bold">Amasoko y'ibanze yo gukurikirana</h2><p className="mt-2 text-sm text-muted-foreground">Aya ni amahuza y'amasoko yo kugenzura amakuru. Kuba ari hano ntibivuze ko inkuru nshya zamaze gukusanywa cyangwa kwemezwa.</p></div>
          <div className="grid gap-4 md:grid-cols-2">
            {sourceGroups.map((group) => {
              const Icon = group.icon;
              return (
                <article key={group.title} className="rounded-2xl border border-border bg-card p-5">
                  <h3 className="flex items-center gap-2 font-semibold"><Icon className="size-5 text-primary" />{group.title}</h3>
                  <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                    {group.sources.map((source) => <li key={source.url}><a className="inline-flex items-center gap-1 text-sm text-primary hover:underline" href={source.url} target="_blank" rel="noopener noreferrer">{source.name}<ArrowUpRight className="size-3.5" /></a></li>)}
                  </ul>
                </article>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-primary/20 bg-primary/5 p-6">
          <div className="flex items-center gap-2"><Sparkles className="size-5 text-primary" /><h2 className="font-bold">Icyiciro gikurikiraho: automatic daily edition</h2></div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">Kugira ngo uru rubuga rujye rwishyiriraho inkuru buri munsi kandi rwohereze WhatsApp mu buryo bwikora, hakenewe RSS/API y'amasoko y'amakuru, scheduler, kubika edition muri database, na WhatsApp Business Cloud API cyangwa undi mutanga serivisi wemewe. Ibyo ntibirashyirwa mu bikorwa muri iyi ntambwe; nta butumwa bwoherezwa kugeza credentials zemejwe kandi zikabikwa mu mutekano.</p>
          <p className="mt-3 text-xs text-muted-foreground">Rwanda Daily Morning ni amakuru n'uburezi rusange, si inama z'ishoramari, ubuvuzi cyangwa amategeko.</p>
        </section>
      </main>
    </>
  );
}

export const Route = createFileRoute("/daily-morning")({
  head: () => pageHead(
    "Rwanda Daily Morning — Rwanda, Africa, Business, AI & Crypto",
    "A daily news and intelligence briefing covering Rwanda, Africa, world affairs, business, AI, technology and crypto, with source links and verification standards.",
    { path: "/daily-morning" },
  ),
  component: DailyMorningPage,
});
