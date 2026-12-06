import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ShieldCheck, Wallet, Pickaxe, Gift, BookOpen, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/crypto-harvest-hub")({
  head: () => pageHead(
    "Crypto Harvest Hub | Rwanda AI Sales Agency",
    "Discover reviewed crypto learning, testnet, airdrop and mining resources with clear eligibility, fees and payout conditions."
  ),
  component: CryptoHarvestLanding,
});

const features = [
  { icon: ShieldCheck, title: "Amahirwe asuzumwa", text: "Dushyiraho amahirwe afite urubuga rwemewe, ibisabwa, amafaranga ashobora gusabwa n'uko payout ikorwa." },
  { icon: Pickaxe, title: "Mining na pools", text: "Menya itandukaniro rya proof-of-work mining na cloud cyangwa pool services. Telefoni yonyine ntihita icukura crypto mu buryo bwizewe." },
  { icon: Gift, title: "Airdrops na testnets", text: "Kurikirana campaigns n'imiyoboro yo kugerageza. Ibi si umushahara kandi nta gihembo cyizewe." },
  { icon: BookOpen, title: "Kwiga no kwinjiza ubumenyi", text: "Shakisha learn-and-earn na faucets, usome amabwiriza n'ibihugu byemerewe mbere yo kwitabira." },
  { icon: Wallet, title: "Public wallet address book", text: "Bika receive addresses rusange gusa. Ntuzigere utanga seed phrase, private key cyangwa wallet password." },
  { icon: Users, title: "Abanyamuryango na referrals", text: "Reba referrals na commissions zemejwe gusa n'amakuru y'uwatanze serivisi; nta balance y'ibihimbano." },
  { icon: ShieldCheck, title: "Igihe cya session n'ibihembo", text: "Session ibika ibikorwa byo kwitabira gusa; ntabwo icukura crypto cyangwa ngo yongere balance. Reward yandikwa ari uko provider yigenga yemeje amafaranga yinjiye n'ikimenyetso gishobora kugenzurwa." },
];

function CryptoHarvestLanding() {
  return <main className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
    <section className="grid items-center gap-10 lg:grid-cols-[1.15fr_.85fr]">
      <div>
        <p className="text-xs font-bold uppercase tracking-[.2em] text-primary">Rwanda AI Sales Agency · Web3 education</p>
        <h1 className="mt-4 max-w-3xl text-4xl font-extrabold tracking-tight sm:text-5xl">Crypto Harvest Hub</h1>
        <p className="mt-5 max-w-2xl text-lg leading-8 text-muted-foreground">Ahantu hamwe ho gushakisha no gukurikirana amahirwe ya crypto asuzumwe: mining resources, airdrops, testnets, faucets, learn-and-earn na staking.</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Button asChild><Link to="/crypto">Injira muri member dashboard <ArrowRight className="ml-2 size-4" /></Link></Button>
          <Button asChild variant="outline"><Link to="/auth">Fungura konti</Link></Button>
        </div>
        <p className="mt-4 max-w-xl text-xs leading-6 text-muted-foreground">Icyitonderwa: Amafaranga ntasezeranywa. Airdrops na testnets bishobora kutagira payout. Reba eligibility, fees n'amabwiriza y'official provider mbere yo gukoresha serivisi.</p>
        <div role="note" className="mt-5 rounded-2xl border border-amber-500/40 bg-amber-500/5 p-4 text-sm leading-6">
          <p className="font-semibold">Kubahiriza amategeko yo mu Rwanda</p>
          <p className="mt-1 text-muted-foreground">Itegeko nº 023/2026 rigenga ibikorwa by'umutungo koranabuhanga rishobora gusaba uruhushya ku bikorwa bimwe na bimwe byo kwamamaza cyangwa gutanga serivisi zijyanye na crypto. Kubera iyo mpamvu, paid crypto promotions, kwakira deposits no gucunga amafaranga y'abanyamuryango ntibikorwa muri iyi Hub kugeza habonetse isuzuma ry'amategeko n'uruhushya rukenewe. Iyi Hub igenewe amakuru rusange n'uburezi gusa; si inama y'ishoramari.</p>
        </div>
      </div>
      <div className="rounded-3xl border bg-card p-6 shadow-sm sm:p-8">
        <div className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary"><ShieldCheck className="size-6" /></div>
        <h2 className="mt-5 text-2xl font-bold">Umutekano ubanza</h2>
        <ul className="mt-4 space-y-3 text-sm leading-6 text-muted-foreground">
          <li>• Ntitugasaba seed phrase cyangwa private keys.</li>
          <li>• Amahirwe agaragara nka verified agomba kugira official source n'amakuru yagenzuwe.</li>
          <li>• Commissions zigaragazwa ari uko provider yemeje ko zishyuwe.</li>
          <li>• Dashboard ntiyohereza crypto kandi ntiyinjira muri wallet yawe.</li>
        </ul>
      </div>
    </section>
    <section className="mt-16">
      <h2 className="text-2xl font-bold sm:text-3xl">Ibyo uzasanga muri Hub</h2>
      <p className="mt-2 max-w-2xl text-muted-foreground">Intego ni ugufasha abanyamuryango gufata ibyemezo bishingiye ku makuru, aho gukurikira amasezerano y'amafaranga yihuse atagenzuwe.</p>
      <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {features.map(({ icon: Icon, title, text }) => <article key={title} className="rounded-2xl border bg-card p-5">
          <Icon className="size-6 text-primary" />
          <h3 className="mt-4 font-semibold">{title}</h3>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{text}</p>
        </article>)}
      </div>
    </section>
    <section className="mt-14 rounded-3xl border border-primary/30 bg-primary/5 p-6 sm:p-8">
      <h2 className="text-xl font-bold">Uko sessions na rewards bikora</h2>
      <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6 text-muted-foreground">
        <li>Hitamo opportunity kandi usome official provider, eligibility, fees, risk n'ibihugu yemera.</li>
        <li>Session ibika igihe n'ibikorwa wakoze; ntihinduka mining hashrate kandi nta mafaranga yikora.</li>
        <li>Ohereza claim ifite provider reference cyangwa transaction evidence; admin ayisuzuma.</li>
        <li>Reward yemezwa gusa iyo provider payment cyangwa blockchain transaction byagenzuwe. Claim itaragenzurwa iguma kuri pending, ntijye muri withdrawable balance.</li>
        <li>Withdrawal iba request gusa kugeza igihe ubwishyu bwoherejwe kandi reference/transaction hash byanditswe.</li>
      </ol>
      <p className="mt-4 text-xs leading-5 text-muted-foreground">Ubu Hub ni directory n'igikoresho cyo gukurikirana ibikorwa, si mining pool cyangwa cloud-mining operator. Nta hashrate, mining revenue, cyangwa automatic payout byemejwe muri iyi platform. Ibi bizahinduka gusa nyuma yo kubona provider contract, infrastructure, verifiable revenue feed na payment integration byemewe.</p>
    </section>
    <section className="mt-14 rounded-3xl bg-muted/50 p-6 sm:p-8">
      <h2 className="text-xl font-bold">Tangira neza</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Kora konti, soma ibisabwa kuri buri opportunity, kandi ukoreshe official links gusa. Ntukishyure amafaranga yo gufungura payout utabanje kwemeza ko provider ari uwo kwizerwa.</p>
      <Button asChild className="mt-5"><Link to="/auth">Tangira hano <ArrowRight className="ml-2 size-4" /></Link></Button>
    </section>
  </main>;
}
