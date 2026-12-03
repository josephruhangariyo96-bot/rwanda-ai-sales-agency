// Deterministic FAQ matcher. Not a generative model: it picks a pre-written answer by keywords.
import type { Lang } from "./i18n-dict";

export type Prices = { starter: number; professional: number; monthly: number };
type Topic = { id: string; keys: string[]; answer: Record<Lang, (p: Prices) => string> };

const TOPICS: Topic[] = [
  {
    id: "guarantee",
    keys: ["guarantee", "garanti", "promise", "income", "revenu", "result", "résultat", "resultat", "izeza", "inyungu", "ibisubizo"],
    answer: {
      en: () => "No. We don't guarantee sales, income or growth — results depend on your business, market and effort. We do guarantee clear scope and honest advice.",
      fr: () => "Non. Nous ne garantissons ni ventes, ni revenus, ni croissance — les résultats dépendent de votre activité, de votre marché et de vos efforts. Nous garantissons un périmètre clair et des conseils honnêtes.",
      rw: () => "Oya. Ntitwizeza ibicuruzwa, inyungu cyangwa iterambere — ibisubizo biterwa n'ubucuruzi bwawe, isoko n'imbaraga ushyiramo. Icyo twizeza ni ibikubiyemo bisobanutse n'inama z'ukuri.",
    },
  },
  {
    id: "payment",
    keys: ["pay", "momo", "mobile money", "payer", "paiement", "ishyur", "transaction", "card", "carte", "ikarita", "visa"],
    answer: {
      en: () => "We accept MTN Mobile Money. Create a payment request on the Pay page to get a reference, pay by MoMo, then submit your transaction ID. We verify every payment by hand before confirming it. International card payments aren't available yet.",
      fr: () => "Nous acceptons MTN Mobile Money. Créez une demande sur la page Paiement pour obtenir une référence, payez par MoMo puis envoyez l'identifiant de transaction. Chaque paiement est vérifié manuellement. Le paiement par carte n'est pas encore disponible.",
      rw: () => "Twakira MTN Mobile Money. Kora icyifuzo ku rupapuro rwo kwishyura ubone indangamwishyuriro, wishyure na MoMo, hanyuma wohereze nimero y'igikorwa. Buri bwishyu tubugenzura mbere yo kubwemeza. Kwishyura n'ikarita ntibirashoboka.",
    },
  },
  {
    id: "price",
    keys: ["price", "cost", "how much", "prix", "tarif", "coût", "cout", "combien", "giciro", "ibiciro", "angahe", "amafaranga", "$"],
    answer: {
      en: (p) => `Indicative prices: Starter $${p.starter} one-time, Professional $${p.professional} one-time, Monthly Support $${p.monthly}/month. Third-party costs (platform subscriptions, API fees, ad spend) are separate. We confirm the final price in writing first.`,
      fr: (p) => `Prix indicatifs : Starter ${p.starter} $ (unique), Professionnel ${p.professional} $ (unique), Support mensuel ${p.monthly} $/mois. Les coûts tiers (abonnements, API, publicité) sont en sus. Le prix final est confirmé par écrit.`,
      rw: (p) => `Ibiciro by'icyerekezo: Intangiriro $${p.starter} rimwe, Umwuga $${p.professional} rimwe, Ubufasha bwa buri kwezi $${p.monthly} ku kwezi. Ikiguzi cy'abandi (ifatabuguzi, API, kwamamaza) ntikirimo. Igiciro cya nyuma cyemezwa mu nyandiko.`,
    },
  },
  {
    id: "chatbot",
    keys: ["chatbot", "bot", "ai", "ia", "intelligence", "gpt", "automat"],
    answer: {
      en: () => "We set up chatbots and automations on platforms you choose, designed around your real customer questions, with a clear hand-off to a person. We'll tell you honestly what a bot can and can't handle. (This FAQ helper itself uses pre-written answers.)",
      fr: () => "Nous configurons des chatbots et automatisations sur les plateformes de votre choix, conçus autour de vos vraies questions clients, avec transfert vers une personne. Nous vous disons honnêtement ce qu'un bot peut gérer. (Cet assistant FAQ utilise des réponses pré-rédigées.)",
      rw: () => "Dushyiraho chatbot n'uburyo bwikora ku mbuga uhisemo, bishingiye ku bibazo nyabyo by'abakiriya bawe, bikohereza ku muntu igihe bikenewe. Tukubwira ukuri ku byo bot ishobora. (Uyu mufasha ukoresha ibisubizo byateguwe mbere.)",
    },
  },
  {
    id: "services",
    keys: ["service", "offer", "propos", "do you do", "serivisi", "mutanga", "whatsapp business", "marketing", "content", "contenu"],
    answer: {
      en: () => "We offer WhatsApp Business setup, AI customer support/chatbot setup, digital marketing, AI-assisted content creation, online sales support and workflow automation reviews. See the Services page for what each includes.",
      fr: () => "Nous proposons la configuration WhatsApp Business, le support client IA / chatbot, le marketing digital, la création de contenu assistée par IA, l'accompagnement à la vente en ligne et l'audit d'automatisation. Voir la page Services.",
      rw: () => "Dutanga gushyiraho WhatsApp Business, chatbot zifasha abakiriya, kwamamaza kuri interineti, gukora ibyo gutangaza hifashishijwe AI, gufasha kugurisha kuri interineti no gusuzuma imirimo ishobora kwikoresha. Reba urupapuro rwa Serivisi.",
    },
  },
  {
    id: "time",
    keys: ["how long", "time", "délai", "delai", "combien de temps", "when", "quand", "igihe", "ryari", "iminsi"],
    answer: {
      en: () => "It depends on scope. A simple WhatsApp Business setup can often be done within a few working days once we have your information; larger projects are scheduled in the written scope.",
      fr: () => "Cela dépend du périmètre. Une configuration WhatsApp Business simple prend souvent quelques jours ouvrables une fois vos informations reçues ; les projets plus importants sont planifiés dans le périmètre écrit.",
      rw: () => "Biterwa n'ibikubiyemo. Gushyiraho WhatsApp Business byoroshye akenshi bifata iminsi mike y'akazi tumaze kubona amakuru yawe; imishinga minini igenwa mu nyandiko y'ibikubiyemo.",
    },
  },
  {
    id: "where",
    keys: ["where", "international", "abroad", "country", "où", "ou etes", "étranger", "hanze", "mahanga", "rwanda", "kigali", "remote", "language", "langue", "ururimi"],
    answer: {
      en: () => "We're based in Rwanda and work with clients in Rwanda and internationally, remotely over WhatsApp and video calls, in English, French or Kinyarwanda.",
      fr: () => "Nous sommes basés au Rwanda et travaillons avec des clients au Rwanda et à l'international, à distance via WhatsApp et visioconférence, en anglais, français ou kinyarwanda.",
      rw: () => "Dukorera mu Rwanda, dukorana n'abakiriya bo mu Rwanda no mu mahanga, kuri WhatsApp no kuri videwo, mu Cyongereza, Igifaransa cyangwa Ikinyarwanda.",
    },
  },
  {
    id: "contact",
    keys: ["contact", "talk", "human", "person", "joseph", "email", "phone", "parler", "humain", "vugana", "umuntu", "telefoni", "imeyili", "twandikire"],
    answer: {
      en: () => "You can message Joseph on WhatsApp at +250 788 328 996, email josephruhangariyo96@gmail.com, or use the enquiry form on the Contact page.",
      fr: () => "Écrivez à Joseph sur WhatsApp au +250 788 328 996, par e-mail à josephruhangariyo96@gmail.com, ou via le formulaire de la page Contact.",
      rw: () => "Wandikira Joseph kuri WhatsApp +250 788 328 996, kuri imeyili josephruhangariyo96@gmail.com, cyangwa ukoreshe ifishi iri ku rupapuro rwa Twandikire.",
    },
  },
];

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export function answerQuestion(q: string, lang: Lang, prices: Prices): { id: string; text: string } | null {
  const n = norm(q);
  let best: { t: Topic; score: number } | null = null;
  for (const t of TOPICS) {
    const score = t.keys.reduce((acc, k) => (n.includes(norm(k)) ? acc + k.length : acc), 0);
    if (score > 0 && (!best || score > best.score)) best = { t, score };
  }
  return best ? { id: best.t.id, text: best.t.answer[lang](prices) } : null;
}