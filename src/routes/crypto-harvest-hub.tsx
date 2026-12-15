import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BookOpen, Gift, Pickaxe, ShieldCheck, Users, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/seo";
import { calculateMiningProfitability } from "@/lib/crypto-harvest-calculator";

export const Route = createFileRoute("/crypto-harvest-hub")({
  head: () =>
    pageHead(
      "Crypto Harvest Hub",
      "Discover reviewed crypto learning, testnet, airdrop and mining resources with clear eligibility, fees and payout conditions.",
      { path: "/crypto-harvest-hub" },
    ),
  component: CryptoHarvestLanding,
});

const features = [
  {
    icon: ShieldCheck,
    title: "Amahirwe asuzumwa",
    text: "Dushyiraho amahirwe afite urubuga rwemewe, ibisabwa, amafaranga ashobora gusabwa n'uko payout ikorwa.",
  },
  {
    icon: Pickaxe,
    title: "Mining na pools",
    text: "Menya itandukaniro rya proof-of-work mining na cloud cyangwa pool services. Telefoni yonyine ntihita icukura crypto mu buryo bwizewe.",
  },
  {
    icon: Gift,
    title: "Airdrops na testnets",
    text: "Kurikirana campaigns n'imiyoboro yo kugerageza. Ibi si umushahara kandi nta gihembo cyizewe.",
  },
  {
    icon: BookOpen,
    title: "Kwiga no kwinjiza ubumenyi",
    text: "Shakisha learn-and-earn na faucets, usome amabwiriza n'ibihugu byemerewe mbere yo kwitabira.",
  },
  {
    icon: Wallet,
    title: "Public wallet address book",
    text: "Bika receive addresses rusange gusa. Ntuzigere utanga seed phrase, private key cyangwa wallet password.",
  },
  {
    icon: Users,
    title: "Abanyamuryango na referrals",
    text: "Reba referrals na commissions zemejwe gusa n'amakuru y'uwatanze serivisi; nta balance y'ibihimbano.",
  },
  {
    icon: ShieldCheck,
    title: "Igihe cya session n'ibihembo",
    text: "Session ibika ibikorwa byo kwitabira gusa; ntabwo icukura crypto cyangwa ngo yongere balance. Reward yandikwa ari uko provider yigenga yemeje amafaranga yinjiye n'ikimenyetso gishobora kugenzurwa.",
  },
];

function MiningProfitabilityCalculator() {
  const [hashrate, setHashrate] = useState("");
  const [networkHashrate, setNetworkHashrate] = useState("500000000");
  const [blockReward, setBlockReward] = useState("3.125");
  const [blocksPerDay, setBlocksPerDay] = useState("144");
  const [coinPrice, setCoinPrice] = useState("60000");
  const [poolFee, setPoolFee] = useState("2");
  const [uptime, setUptime] = useState("95");
  const [powerWatts, setPowerWatts] = useState("3000");
  const [electricityRate, setElectricityRate] = useState("0.12");
  const [hardwareCost, setHardwareCost] = useState("5000");
  const [hardwareLifeMonths, setHardwareLifeMonths] = useState("24");
  const [maintenanceDaily, setMaintenanceDaily] = useState("0");
  const [coolingDaily, setCoolingDaily] = useState("0");

  const {
    valid,
    calculationsValid,
    estimatedCoinsPerDay,
    grossDaily,
    poolCost,
    electricityCost,
    operatingExtras,
    hardwareDepreciationDaily,
    netDaily,
    hardwarePayback,
  } = calculateMiningProfitability({
    hashrate,
    networkHashrate,
    blockReward,
    blocksPerDay,
    coinPrice,
    poolFee,
    uptime,
    powerWatts,
    electricityRate,
    hardwareCost,
    hardwareLifeMonths,
    maintenanceDaily,
    coolingDaily,
  });
  const formatUsd = (amount: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 2,
    }).format(amount);
  const fieldClass = "mt-1 w-full rounded-lg border bg-background px-3 py-2 text-sm";
  const fields = [
    {
      label: "Verified miner hashrate (TH/s) — enter only a real provider/device value",
      value: hashrate,
      set: setHashrate,
      step: "any",
    },
    {
      label: "Network hashrate (TH/s)",
      value: networkHashrate,
      set: setNetworkHashrate,
      step: "any",
    },
    {
      label: "Block reward (coin)",
      value: blockReward,
      set: setBlockReward,
      step: "any",
    },
    {
      label: "Blocks per day",
      value: blocksPerDay,
      set: setBlocksPerDay,
      step: "1",
    },
    {
      label: "Coin price (USD)",
      value: coinPrice,
      set: setCoinPrice,
      step: "any",
    },
    {
      label: "Pool fee (%)",
      value: poolFee,
      set: setPoolFee,
      step: "any",
    },
    {
      label: "Uptime (%)",
      value: uptime,
      set: setUptime,
      step: "any",
    },
    {
      label: "Power consumption (watts)",
      value: powerWatts,
      set: setPowerWatts,
      step: "any",
    },
    {
      label: "Electricity price (USD/kWh)",
      value: electricityRate,
      set: setElectricityRate,
      step: "any",
    },
    {
      label: "Hardware cost (USD)",
      value: hardwareCost,
      set: setHardwareCost,
      step: "any",
    },
    {
      label: "Hardware lifespan (months)",
      value: hardwareLifeMonths,
      set: setHardwareLifeMonths,
      step: "1",
    },
    {
      label: "Maintenance and repairs (USD/day)",
      value: maintenanceDaily,
      set: setMaintenanceDaily,
      step: "any",
    },
    {
      label: "Cooling and other operating costs (USD/day)",
      value: coolingDaily,
      set: setCoolingDaily,
      step: "any",
    },
  ];

  return (
    <section className="mt-14 rounded-3xl border bg-card p-6 shadow-sm sm:p-8">
      <div className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-primary">
          Free mining tool
        </p>
        <h2 className="mt-2 text-2xl font-bold sm:text-3xl">Mining profitability calculator</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Gerageza kubara amafaranga ashobora kwinjira ugereranyije hashrate, block reward, pool fee
          n'amashanyarazi. Iyi ni estimate ishingiye ku mibare winjije, si payout nyayo cyangwa
          isezerano ry'inyungu.
        </p>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {fields.map((field) => (
          <label key={field.label} className="text-sm font-medium">
            {field.label}
            <input
              className={fieldClass}
              type="number"
              min="0"
              step={field.step}
              inputMode="decimal"
              value={field.value}
              onChange={(event) => field.set(event.target.value)}
            />
          </label>
        ))}
      </div>

      <div className="mt-6 rounded-2xl bg-muted/60 p-4 sm:p-5">
        {!valid ? (
          <p className="text-sm font-medium text-destructive">
            Shyiramo hashrate yemejwe n’igikoresho cyangwa provider nyayo mbere yo kureba
            estimate. Ntukoreshe imibare y’impimbano. Reba buri murongo: imibare igomba kuba hagati
            ya 0 na
            1,000,000,000,000; network hashrate, blocks/day na hardware lifespan bigomba kuruta
            zero; uptime na pool fee ntibigomba kurenga 100%.
          </p>
        ) : !calculationsValid ? (
          <p className="text-sm font-medium text-destructive">
            Iyi mibare itanga igisubizo kinini cyane kidashobora kubarwa neza. Gabanya inputs
            cyangwa usuzume units za hashrate n'ibiciro.
          </p>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <p className="text-xs text-muted-foreground">Estimated gross / day</p>
                <p className="mt-1 text-xl font-bold tabular-nums">{formatUsd(grossDaily)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Electricity / day</p>
                <p className="mt-1 text-xl font-bold tabular-nums">{formatUsd(electricityCost)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Maintenance + cooling / day</p>
                <p className="mt-1 text-xl font-bold tabular-nums">{formatUsd(operatingExtras)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Hardware depreciation / day</p>
                <p className="mt-1 text-xl font-bold tabular-nums">
                  {formatUsd(hardwareDepreciationDaily)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Estimated net / day</p>
                <p
                  className={`mt-1 text-xl font-bold tabular-nums ${
                    netDaily >= 0 ? "text-emerald-600" : "text-destructive"
                  }`}
                >
                  {formatUsd(netDaily)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Estimated net / 30 days</p>
                <p className="mt-1 text-xl font-bold tabular-nums">{formatUsd(netDaily * 30)}</p>
              </div>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              Estimated production: {estimatedCoinsPerDay.toFixed(8)} coin/day · Pool fee:{" "}
              {formatUsd(poolCost)}/day · Hardware payback estimate: {hardwarePayback}.
            </p>
          </>
        )}
      </div>

      <p className="mt-4 text-xs leading-5 text-muted-foreground">
        Ibyo kwitondera: iyi calculator ikoresha assumptions winjije, si live network cyangwa
        provider data. Hash rate ya miner na network bigomba kuba mu unit imwe (TH/s). Ku mibare ya
        EH/s, koresha 1 EH/s = 1,000,000 TH/s. Calculator ntiyinjiza difficulty changes, block-fee
        variation, stale shares, taxes cyangwa payout thresholds. Hardware depreciation ibarwa
        hifashishijwe lifespan winjije; ntabwo ari market resale value. Maintenance na cooling
        bigomba kwinjizwa n’ukoresha nk’ikigereranyo cya buri munsi. Hindura inputs ukoresheje
        amakuru agezweho aturuka kuri official network na pool; estimates zishobora guhinduka cyane.
      </p>
    </section>
  );
}

function CryptoHarvestLanding() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
      <section className="grid items-center gap-10 lg:grid-cols-[1.15fr_.85fr]">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.2em] text-primary">
            Rwanda AI Sales Agency · Web3 education
          </p>
          <h1 className="mt-4 max-w-3xl text-4xl font-extrabold tracking-tight sm:text-5xl">
            Crypto Harvest Hub
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-8 text-muted-foreground">
            Ahantu hamwe ho gushakisha no gukurikirana amahirwe ya crypto asuzumwe: mining
            resources, airdrops, testnets, faucets, learn-and-earn na staking.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild>
              <Link to="/crypto">
                Injira muri member dashboard <ArrowRight className="ml-2 size-4" />
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/auth">Fungura konti</Link>
            </Button>
            <Button asChild>
              <a href="#free-mining">Free Mining &amp; Free Rewards</a>
            </Button>
            <Button asChild variant="outline">
              <a href="#paid-mining">Paid Mining / Buy Hashrate</a>
            </Button>
          </div>
          <p className="mt-4 max-w-xl text-xs leading-6 text-muted-foreground">
            Icyitonderwa: Amafaranga ntasezeranywa. Airdrops na testnets bishobora kutagira payout.
            Reba eligibility, fees n'amabwiriza y'official provider mbere yo gukoresha serivisi.
          </p>
          <div
            role="note"
            className="mt-5 rounded-2xl border border-amber-500/40 bg-amber-500/5 p-4 text-sm leading-6"
          >
            <p className="font-semibold">Kubahiriza amategeko yo mu Rwanda</p>
            <p className="mt-1 text-muted-foreground">
              Itegeko nº 023/2026 rigenga ibikorwa by'umutungo koranabuhanga rishobora gusaba
              uruhushya ku bikorwa bimwe na bimwe byo kwamamaza cyangwa gutanga serivisi zijyanye na
              crypto. Kubera iyo mpamvu, paid crypto promotions, kwakira deposits no gucunga
              amafaranga y'abanyamuryango ntibikorwa muri iyi Hub kugeza habonetse isuzuma
              ry'amategeko n'uruhushya rukenewe. Iyi Hub igenewe amakuru rusange n'uburezi gusa; si
              inama y'ishoramari.
            </p>
          </div>
        </div>

        <div className="rounded-3xl border bg-card p-6 shadow-sm sm:p-8">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <ShieldCheck className="size-6" />
          </div>
          <h2 className="mt-5 text-2xl font-bold">Umutekano ubanza</h2>
          <ul className="mt-4 space-y-3 text-sm leading-6 text-muted-foreground">
            <li>• Ntitugasaba seed phrase cyangwa private keys.</li>
            <li>
              • Amahirwe agaragara nka verified agomba kugira official source n'amakuru yagenzuwe.
            </li>
            <li>• Commissions zigaragazwa ari uko provider yemeje ko zishyuwe.</li>
            <li>• Dashboard ntiyohereza crypto kandi ntiyinjira muri wallet yawe.</li>
          </ul>
        </div>
      </section>

      <section className="mt-14 grid gap-5 md:grid-cols-2" aria-label="Mining options">
        <article
          id="free-mining"
          className="scroll-mt-24 rounded-3xl border border-emerald-500/30 bg-card p-6 shadow-sm sm:p-8"
        >
          <p className="text-xs font-bold uppercase tracking-[.18em] text-emerald-600">
            No-purchase participation
          </p>
          <h2 className="mt-2 text-2xl font-bold">Free Mining &amp; Free Rewards</h2>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Shakisha imiyoboro ya Proof-of-Work ifite uburyo bwo kwinjira nta kwishyura mbere,
            hamwe na airdrops, faucets, testnets na learn-and-earn. Ibi bizashyirwa mu byiciro
            bitandukanye kugira ngo points, test tokens n'ibihembo bitaremezwa bititiranywa na
            mining cyangwa amafaranga ushobora kubikuza.
          </p>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-muted-foreground">
            <li>Official source, eligibility n'ibihugu byemerewe bigomba kugenzurwa.</li>
            <li>Nta deposit cyangwa purchase isabwa ngo ubone urutonde rw'amahirwe ya free.</li>
            <li>Reward ijya muri withdrawable balance ari uko yemejwe n'isoko yigenga.</li>
          </ul>
          <p className="mt-5 rounded-xl bg-muted p-3 text-xs leading-5 text-muted-foreground">
            Telefoni ishobora gukurikirana tasks cyangwa rewards, ariko ntabwo buri app yitwa
            “mining” ikora Proof-of-Work nyayo. Nta coin zose zo ku isi zishobora gucukurwa;
            tuzerekana gusa networks zifite mining ishoboka n'amakuru yemejwe.
          </p>
        </article>
        <article
          id="paid-mining"
          className="scroll-mt-24 rounded-3xl border border-amber-500/30 bg-card p-6 shadow-sm sm:p-8"
        >
          <p className="text-xs font-bold uppercase tracking-[.18em] text-amber-600">
            Purchase disabled until verified
          </p>
          <h2 className="mt-2 text-2xl font-bold">Paid Mining / Buy Hashrate</h2>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Aha hazashyirwa provider offers, contract duration, hashrate, electricity/hosting,
            pool fees, payout thresholds, country restrictions n'amabwiriza yo gusubizwa
            amafaranga.
            Mbere yo kwishyura, tuzabara ikiguzi cyose n'ingaruka zishoboka.
          </p>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-muted-foreground">
            <li>Provider agomba kugenzurwa kandi amakuru ye akagira official evidence.</li>
            <li>
              Checkout iguma ifunze iyo fees, hashrate cyangwa payout rules bituzuye cyangwa
              bishaje.
            </li>
            <li>
              Nta contract igurwa, nta MoMo/USDT yoherezwa kandi nta nyungu yizewe isezeranywa.
            </li>
          </ul>
          <p className="mt-5 rounded-xl bg-muted p-3 text-xs leading-5 text-muted-foreground">
            Merged mining izagaragazwa gusa ku coins provider yemeje ko zishyigikiwe na parent
            hashrate imwe; ntabwo bivuze ko coin zose zishobora gucukurwa hamwe.
          </p>
        </article>
      </section>

      <MiningProfitabilityCalculator />

      <section className="mt-16">
        <h2 className="text-2xl font-bold sm:text-3xl">Ibyo uzasanga muri Hub</h2>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Intego ni ugufasha abanyamuryango gufata ibyemezo bishingiye ku makuru, aho gukurikira
          amasezerano y'amafaranga yihuse atagenzuwe.
        </p>
        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, text }) => (
            <article key={title} className="rounded-2xl border bg-card p-5">
              <Icon className="size-6 text-primary" />
              <h3 className="mt-4 font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-14 rounded-3xl border border-primary/30 bg-primary/5 p-6 sm:p-8">
        <h2 className="text-xl font-bold">Uko sessions na rewards bikora</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6 text-muted-foreground">
          <li>
            Hitamo opportunity kandi usome official provider, eligibility, fees, risk n'ibihugu
            yemera.
          </li>
          <li>
            Session ibika igihe n'ibikorwa wakoze; ntihinduka mining hashrate kandi nta mafaranga
            yikora.
          </li>
          <li>
            Ohereza claim ifite provider reference cyangwa transaction evidence; admin ayisuzuma.
          </li>
          <li>
            Reward yemezwa gusa iyo provider payment cyangwa blockchain transaction byagenzuwe.
            Claim itaragenzurwa iguma kuri pending, ntijye muri withdrawable balance.
          </li>
          <li>
            Withdrawal iba request gusa kugeza igihe ubwishyu bwoherejwe kandi reference/transaction
            hash byanditswe.
          </li>
        </ol>
        <p className="mt-4 text-xs leading-5 text-muted-foreground">
          Ubu Hub ni directory n'igikoresho cyo gukurikirana ibikorwa, si mining pool cyangwa
          cloud-mining operator. Nta hashrate, mining revenue, cyangwa automatic payout byemejwe
          muri iyi platform. Ibi bizahinduka gusa nyuma yo kubona provider contract, infrastructure,
          verifiable revenue feed na payment integration byemewe.
        </p>
      </section>

      <section className="mt-14 rounded-3xl bg-muted/50 p-6 sm:p-8">
        <h2 className="text-xl font-bold">Tangira neza</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          Kora konti, soma ibisabwa kuri buri opportunity, kandi ukoreshe official links gusa.
          Ntukishyure amafaranga yo gufungura payout utabanje kwemeza ko provider ari uwo kwizerwa.
        </p>
        <Button asChild className="mt-5">
          <Link to="/auth">
            Tangira hano <ArrowRight className="ml-2 size-4" />
          </Link>
        </Button>
      </section>
    </main>
  );
}
