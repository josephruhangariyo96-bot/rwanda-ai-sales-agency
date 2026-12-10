import type { Lang } from "./i18n-dict";

const en = {
  title: "AI Global Campaign Centre",
  subtitle:
    "Prepare advertising campaigns for Rwanda and international audiences from one workspace.",
  buildTitle: "Build your campaign",
  buildHint: "AI prepares copy; you review it before publishing.",
  business: "Business or brand name",
  market: "Target market",
  offer: "Product, service or announcement",
  audience: "Target audience",
  language: "Campaign language",
  details: "Verified details, location, contact and offer terms",
  detailsPlaceholder:
    "Only include facts you can verify. Do not enter passwords or private customer data.",
  channels: "Channels to prepare",
  tone: "Campaign tone",
  generate: "Generate campaign with AI",
  generating: "Preparing campaign...",
  required: "Add a business name, offer, target audience, market and at least one channel.",
  invalid: "Check the campaign details. Some fields are missing, too long or invalid.",
  provider:
    "AI provider is not configured. Ask the site administrator to configure Gemini or OpenRouter.",
  rate: "AI usage limit reached. Wait one minute and try again.",
  failed: "AI could not complete this draft. Please check your sign-in and try again.",
  signIn: "Please sign in and try again. Your campaign has not been published.",
  aiNotice:
    "AI generation requires a signed-in account and a configured server-side provider. Review facts, translations and legal requirements before use.",
  reachTitle: "Reach audiences worldwide",
  reachBody:
    "Prepare one campaign for multiple channels, with local wording for Rwanda and other selected markets.",
  publishingTitle: "Publishing and automation controls",
  publishingBody:
    "Direct publishing, scheduling and automated replies are not connected yet. They require each platform's official API, account authorization, permissions, rate limits and human approval.",
  safety: "No unsolicited mass messages, fake engagement or bypassing platform restrictions.",
  noSpend: "Ad budgets and external platform charges are never spent automatically.",
  draftTitle: "AI campaign draft",
  copy: "Copy",
  copied: "Copied",
  copyError: "Copy is unavailable in this browser. Select the draft text and copy it manually.",
  draftOnly: "Draft only — nothing has been published or sent.",
  paymentsTitle: "Admin-approved advertising payments",
  paymentsBody:
    "Every paid campaign must receive a written quote from Admin first. Admin confirms the service fee and approved advertising budget; AI estimates are not invoices and never trigger a charge.",
  paymentSteps: [
    "Send a campaign brief with your audience, channels, duration and budget range.",
    "Admin reviews the scope and confirms the exact amount and what it covers.",
    "Use the official payment page and the payment instructions issued for your approved quote.",
    "Admin verifies the MTN Mobile Money or USDT TRC20 transaction before campaign activation.",
  ],
  paymentVerify:
    "A screenshot or AI calculation alone cannot activate a campaign. Admin must match and verify the payment.",
  requestQuote: "Request an advertising quote",
  paymentPortal: "Open payment portal",
  portalNote:
    "The current portal supports existing agency payment plans. Campaign-specific invoices and automatic ad-platform settlement are not connected; Admin must confirm the quote and payment route before accepting campaign funds.",
  supportPrompt: "Need managed publishing or a paid campaign quote?",
  supportLink: "Request advertising support",
  langEnglish: "English",
  langFrench: "French",
  langKinyarwanda: "Kinyarwanda",
  toneFriendly: "Friendly and persuasive",
  toneProfessional: "Professional and informative",
  toneConfident: "Confident and concise",
  toneWarm: "Warm and community-focused",
};
const fr: typeof en = {
  title: "Centre mondial de campagnes IA",
  subtitle:
    "Préparez des campagnes publicitaires pour le Rwanda et les marchés internationaux depuis un seul espace.",
  buildTitle: "Créer votre campagne",
  buildHint: "L'IA prépare les textes ; vous les vérifiez avant publication.",
  business: "Nom de l'entreprise ou de la marque",
  market: "Marché cible",
  offer: "Produit, service ou annonce",
  audience: "Public cible",
  language: "Langue de la campagne",
  details: "Informations vérifiées, lieu, contact et conditions de l'offre",
  detailsPlaceholder:
    "Indiquez uniquement des faits vérifiables. Ne saisissez pas de mots de passe ni de données privées de clients.",
  channels: "Canaux à préparer",
  tone: "Ton de la campagne",
  generate: "Générer la campagne avec l'IA",
  generating: "Préparation de la campagne...",
  required:
    "Ajoutez le nom de l'entreprise, l'offre, le public cible, le marché et au moins un canal.",
  invalid:
    "Vérifiez les informations de la campagne. Certains champs sont manquants, trop longs ou invalides.",
  provider:
    "Le fournisseur IA n'est pas configuré. Demandez à l'administrateur de configurer Gemini ou OpenRouter.",
  rate: "La limite d'utilisation de l'IA est atteinte. Attendez une minute puis réessayez.",
  failed: "L'IA n'a pas pu préparer ce brouillon. Vérifiez votre connexion puis réessayez.",
  signIn: "Veuillez vous connecter et réessayer. Votre campagne n'a pas été publiée.",
  aiNotice:
    "La génération IA nécessite une session ouverte et un fournisseur configuré côté serveur. Vérifiez les faits, les traductions et les obligations légales avant utilisation.",
  reachTitle: "Touchez des publics dans le monde entier",
  reachBody:
    "Préparez une campagne pour plusieurs canaux avec un langage adapté au Rwanda et aux autres marchés choisis.",
  publishingTitle: "Contrôles de publication et d'automatisation",
  publishingBody:
    "La publication directe, la programmation et les réponses automatiques ne sont pas encore connectées. Elles nécessitent l'API officielle de chaque plateforme, l'autorisation du compte, les permissions, la gestion des limites et une validation humaine.",
  safety:
    "Pas de messages de masse non sollicités, de faux engagement ni de contournement des règles des plateformes.",
  noSpend:
    "Aucun budget publicitaire ni frais de plateforme externe n'est dépensé automatiquement.",
  draftTitle: "Brouillon de campagne IA",
  copy: "Copier",
  copied: "Copié",
  copyError:
    "La copie n'est pas disponible dans ce navigateur. Sélectionnez le texte et copiez-le manuellement.",
  draftOnly: "Brouillon uniquement — rien n'a été publié ni envoyé.",
  paymentsTitle: "Paiements publicitaires approuvés par l'administrateur",
  paymentsBody:
    "Chaque campagne payante doit d'abord faire l'objet d'un devis écrit de l'administrateur. Celui-ci confirme les frais de service et le budget publicitaire approuvé ; les estimations IA ne sont pas des factures.",
  paymentSteps: [
    "Envoyez un brief avec votre public, les canaux, la durée et la fourchette de budget.",
    "L'administrateur examine le périmètre et confirme le montant exact et son contenu.",
    "Utilisez la page de paiement officielle et les instructions liées au devis approuvé.",
    "L'administrateur vérifie la transaction MTN Mobile Money ou USDT TRC20 avant l'activation.",
  ],
  paymentVerify:
    "Une capture d'écran ou un calcul IA ne suffit pas. L'administrateur doit identifier et vérifier le paiement.",
  requestQuote: "Demander un devis publicitaire",
  paymentPortal: "Ouvrir le portail de paiement",
  portalNote:
    "Le portail actuel prend en charge les forfaits existants de l'agence. Les factures propres aux campagnes et le règlement automatique des plateformes ne sont pas connectés ; l'administrateur doit confirmer le devis et le mode de paiement.",
  supportPrompt: "Besoin d'une publication gérée ou d'un devis publicitaire ?",
  supportLink: "Demander un accompagnement publicitaire",
  langEnglish: "Anglais",
  langFrench: "Français",
  langKinyarwanda: "Kinyarwanda",
  toneFriendly: "Amical et persuasif",
  toneProfessional: "Professionnel et informatif",
  toneConfident: "Assuré et concis",
  toneWarm: "Chaleureux et communautaire",
};
const rw: typeof en = {
  title: "Ikigo cya AI cyo Gutegura Amatangazo ku Isi",
  subtitle: "Tegura amatangazo agenewe u Rwanda n'amasoko mpuzamahanga ahantu hamwe.",
  buildTitle: "Tegura itangazo ryawe",
  buildHint: "AI itegura amagambo; ubanza kuyasuzuma mbere yo kuyatangaza.",
  business: "Izina ry'ikigo cyangwa ikirango",
  market: "Isoko ugamije",
  offer: "Igicuruzwa, serivisi cyangwa inkuru ushaka gutangaza",
  audience: "Abantu ugamije kugeraho",
  language: "Ururimi rw'itangazo",
  details: "Amakuru yagenzuwe, aho uherereye, aho bakubonera n'amabwiriza y'igiciro",
  detailsPlaceholder:
    "Andikamo amakuru ushobora kwemeza gusa. Ntushyiremo ijambobanga cyangwa amakuru bwite y'abakiriya.",
  channels: "Imbuga n'uburyo bwo kwamamaza",
  tone: "Imvugo y'itangazo",
  generate: "Kora itangazo ukoresheje AI",
  generating: "Itangazo rirategurwa...",
  required:
    "Andika izina ry'ikigo, ibyo utanga, abo ugamije, isoko n'uburyo nibura bumwe bwo kwamamaza.",
  invalid: "Ongera urebe amakuru y'itangazo. Hari ibibura, birenze uburebure cyangwa bitari byo.",
  provider: "Serivisi ya AI ntirashyirwaho. Saba umuyobozi gushyiraho Gemini cyangwa OpenRouter.",
  rate: "Umubare w'ibikorwa bya AI wemerewe urangiye. Tegereza umunota wongere ugerageze.",
  failed: "AI ntiyashoboye gutegura iri tangazo. Reba niba winjiye muri konti wongere ugerageze.",
  signIn: "Banza winjire muri konti wongere ugerageze. Itangazo ryawe ntiryatangajwe.",
  aiNotice:
    "Gukoresha AI bisaba konti winjiyemo na serivisi ya AI yashyizweho ku ruhande rwa server. Banza ugenzure amakuru, ubusemuzi n'amategeko mbere yo gukoresha itangazo.",
  reachTitle: "Gera ku bakiriya bo hirya no hino ku isi",
  reachBody:
    "Tegura itangazo rimwe rigenewe imbuga nyinshi, rihuje n'u Rwanda n'andi masoko wahisemo.",
  publishingTitle: "Igenzura ryo gutangaza no gukoresha robots",
  publishingBody:
    "Gutangaza ako kanya, guteganya igihe n'ibisubizo byikora ntibirahuzwa n'imbuga. Bisaba API zemewe, uburenganzira bwa konti, permissions, kugenzura imipaka n'iyemezwa n'umuntu.",
  safety:
    "Nta butumwa bwinshi butasabwe, nta kwiyitirira abantu cyangwa kurenga ku mabwiriza y'imbuga.",
  noSpend: "Amafaranga yo kwamamaza cyangwa ayo guha izindi mbuga ntakoreshwa atabanje kwemezwa.",
  draftTitle: "Umushinga w'itangazo wakozwe na AI",
  copy: "Koporora",
  copied: "Byakoporowe",
  copyError: "Koporora ntibishobotse muri iyi browser. Hitamo amagambo y'itangazo uyakoporore.",
  draftOnly: "Ni umushinga gusa — nta tangazo ryatangajwe cyangwa ubutumwa bwoherejwe.",
  paymentsTitle: "Kwishyura kwamamaza byemejwe n'ubuyobozi",
  paymentsBody:
    "Kwamamaza kwishyurwa kubanza guhabwa igiciro cyemejwe mu nyandiko n'ubuyobozi. Ubuyobozi bwemeza ikiguzi cya serivisi n'ingengo y'imari; imibare ya AI si inyemezabwishyu.",
  paymentSteps: [
    "Ohereza ibisobanuro by'itangazo, abo rigenewe, imbuga, igihe rizamara n'ingengo y'imari uteganya.",
    "Ubuyobozi busuzuma ibyo usaba bukemeza amafaranga nyayo n'ibiyakubiyemo.",
    "Koresha urupapuro rwemewe rwo kwishyura n'amabwiriza wahawe.",
    "Ubuyobozi bugenzura ubwishyu bwa MTN Mobile Money cyangwa USDT TRC20 mbere yo gutangiza kwamamaza.",
  ],
  paymentVerify:
    "Ifoto y'ubwishyu cyangwa imibare ya AI byonyine ntibituma kwamamaza gutangira. Ubuyobozi bugomba guhuza no kwemeza ubwishyu.",
  requestQuote: "Saba igiciro cyo kwamamaza",
  paymentPortal: "Fungura urubuga rwo kwishyura",
  portalNote:
    "Urubuga rwo kwishyura ruriho rushyigikira paki zisanzwe z'ikigo. Inyemezabwishyu zihariye zo kwamamaza no kohereza amafaranga ku mbuga ntibirahuzwa; ubuyobozi bugomba kubanza kwemeza igiciro n'uburyo bwo kwishyura.",
  supportPrompt: "Ukeneye ko tugufasha gutangaza cyangwa igiciro cyo kwamamaza?",
  supportLink: "Saba ubufasha mu kwamamaza",
  langEnglish: "Icyongereza",
  langFrench: "Igifaransa",
  langKinyarwanda: "Ikinyarwanda",
  toneFriendly: "Ubwuzu kandi bushishikariza",
  toneProfessional: "Ubunyamwuga kandi busobanura",
  toneConfident: "Icyizere kandi kigufi",
  toneWarm: "Ubushyuhe n'ubumwe bw'abaturage",
};

export const CAMPAIGN_COPY: Record<Lang, typeof en> = { en, fr, rw };
