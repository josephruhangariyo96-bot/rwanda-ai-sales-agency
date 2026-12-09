import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Copy, Sparkles, WandSparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/site/PageHeader";
import { pageHead } from "@/lib/seo";
import { generateStudioContent } from "@/lib/ai.functions";
import { useI18n } from "@/lib/i18n";
import type { Lang } from "@/lib/i18n-dict";

type Mode = "social" | "ad" | "video" | "image" | "translation" | "plan";
const modes: { id: Mode; label: string; description: string }[] = [
  {
    id: "social",
    label: "Social post",
    description: "Create a structured post for your social channels.",
  },
  {
    id: "ad",
    label: "Ad copy",
    description: "Draft a clear promotional message and call to action.",
  },
  {
    id: "video",
    label: "Video script",
    description: "Outline a short video with a hook and closing CTA.",
  },
  {
    id: "image",
    label: "Image prompt",
    description: "Build a detailed prompt for an image-generation tool.",
  },
  {
    id: "translation",
    label: "Translation brief",
    description: "Prepare source text and target-language instructions.",
  },
  { id: "plan", label: "Content plan", description: "Create a simple seven-day publishing plan." },
];

const studioCopy: Record<
  Lang,
  {
    title: string;
    subtitle: string;
    workspace: string;
    workspaceDescription: string;
    chooseTool: string;
    briefTitle: string;
    businessName: string;
    audience: string;
    offer: string;
    outputLanguage: string;
    tone: string;
    sourceText: string;
    extraDetails: string;
    sourcePlaceholder: string;
    detailsPlaceholder: string;
    creativeBrief: string;
    copied: string;
    copyBrief: string;
    generating: string;
    generate: string;
    promptNote: string;
    generatedResult: string;
    securityNote: string;
    businessPlaceholder: string;
    audiencePlaceholder: string;
    offerPlaceholder: string;
    toneOptions: { friendly: string; confident: string; warm: string; simple: string };
  }
> = {
  en: {
    title: "AI World Studio",
    subtitle:
      "Your practical workspace for planning, drafting and preparing better business content.",
    workspace: "Studio workspace",
    workspaceDescription:
      "Create social posts, ads, video scripts, image prompts, translations and weekly content plans with AI-powered writing.",
    chooseTool: "Choose a tool",
    briefTitle: "Your business brief",
    businessName: "Business name",
    audience: "Target audience",
    offer: "Product or service",
    outputLanguage: "Output language",
    tone: "Tone",
    sourceText: "Source text",
    extraDetails: "Extra details",
    sourcePlaceholder: "Paste the text to translate...",
    detailsPlaceholder: "Add benefits, prices, location, dates or other context...",
    creativeBrief: "Your creative brief",
    copied: "Copied",
    copyBrief: "Copy brief",
    generating: "Generating...",
    generate: "Generate with AI",
    promptNote:
      "This is a structured prompt/brief, not a claim that an AI model has generated final content.",
    generatedResult: "AI-generated result",
    securityNote:
      "AI requests are processed securely on the server. Do not submit passwords, private customer data or other sensitive information.",
    businessPlaceholder: "e.g. Kigali Fashion House",
    audiencePlaceholder: "e.g. Young professionals in Kigali",
    offerPlaceholder: "What are you promoting?",
    toneOptions: {
      friendly: "Friendly and professional",
      confident: "Confident and persuasive",
      warm: "Warm and conversational",
      simple: "Simple and informative",
    },
  },
  fr: {
    title: "AI World Studio",
    subtitle:
      "Votre espace pratique pour planifier, rédiger et préparer de meilleurs contenus professionnels.",
    workspace: "Espace de création",
    workspaceDescription:
      "Créez des publications, publicités, scripts vidéo, prompts d'images, traductions et calendriers de contenu avec l'aide de l'IA.",
    chooseTool: "Choisir un outil",
    briefTitle: "Votre brief commercial",
    businessName: "Nom de l'entreprise",
    audience: "Public cible",
    offer: "Produit ou service",
    outputLanguage: "Langue du résultat",
    tone: "Ton",
    sourceText: "Texte source",
    extraDetails: "Détails supplémentaires",
    sourcePlaceholder: "Collez le texte à traduire...",
    detailsPlaceholder: "Ajoutez les avantages, prix, lieu, dates ou autres informations...",
    creativeBrief: "Votre brief créatif",
    copied: "Copié",
    copyBrief: "Copier le brief",
    generating: "Génération...",
    generate: "Générer avec l'IA",
    promptNote:
      "Il s'agit d'un brief structuré, et non de la confirmation qu'un modèle IA a déjà généré le contenu final.",
    generatedResult: "Résultat généré par l'IA",
    securityNote:
      "Les demandes IA sont traitées de manière sécurisée sur le serveur. N'envoyez pas de mots de passe ni de données privées ou sensibles.",
    businessPlaceholder: "Ex. : Kigali Fashion House",
    audiencePlaceholder: "Ex. : Jeunes professionnels à Kigali",
    offerPlaceholder: "Que souhaitez-vous promouvoir ?",
    toneOptions: {
      friendly: "Amical et professionnel",
      confident: "Assuré et persuasif",
      warm: "Chaleureux et conversationnel",
      simple: "Simple et informatif",
    },
  },
  rw: {
    title: "AI World Studio",
    subtitle: "Ahantu hagufasha gutegura, kwandika no kunoza ibirimo by'ubucuruzi bwawe.",
    workspace: "Ahakorerwa ibihangano",
    workspaceDescription:
      "Kora ubutumwa bwo ku mbuga nkoranyambaga, amatangazo, inyandiko za videwo, amabwiriza y'amashusho, ubusemuzi na gahunda y'ibirimo ukoresheje AI.",
    chooseTool: "Hitamo igikoresho",
    briefTitle: "Ibisobanuro by'ubucuruzi bwawe",
    businessName: "Izina ry'ubucuruzi",
    audience: "Abantu ugamije kugeraho",
    offer: "Igicuruzwa cyangwa serivisi",
    outputLanguage: "Ururimi rw'igisubizo",
    tone: "Imvugo",
    sourceText: "Inyandiko y'umwimerere",
    extraDetails: "Andi makuru",
    sourcePlaceholder: "Shyiramo inyandiko ushaka gusemura...",
    detailsPlaceholder:
      "Ongeraho inyungu, ibiciro, aho biherereye, amatariki cyangwa andi makuru...",
    creativeBrief: "Ibisobanuro by'igihangano",
    copied: "Byakoporowe",
    copyBrief: "Koporora ibisobanuro",
    generating: "Birimo gutegurwa...",
    generate: "Kora ukoresheje AI",
    promptNote:
      "Ibi ni ibisobanuro biteguye guha AI; ntibivuze ko AI yamaze gukora igihangano cya nyuma. Banza usuzume igisubizo mbere yo kugikoresha.",
    generatedResult: "Igisubizo cyakozwe na AI",
    securityNote:
      "Ubusabe bwa AI butunganyirizwa kuri server mu mutekano. Ntushyiremo ijambo ry'ibanga, amakuru bwite y'abakiriya cyangwa andi makuru y'ibanga.",
    businessPlaceholder: "Urugero: Kigali Fashion House",
    audiencePlaceholder: "Urugero: Urubyiruko rukorera i Kigali",
    offerPlaceholder: "Ni iki ushaka kwamamaza?",
    toneOptions: {
      friendly: "Ubwuzu kandi kinyamwuga",
      confident: "Icyizere kandi gikurura abantu",
      warm: "Ubutumwa bwuje urugwiro",
      simple: "Byoroshye kandi bisobanutse",
    },
  },
};
const modeCopy: Record<Lang, Record<Mode, { label: string; description: string }>> = {
  en: {
    social: {
      label: "Social post",
      description: "Create a structured post for your social channels.",
    },
    ad: { label: "Ad copy", description: "Draft a clear promotional message and call to action." },
    video: {
      label: "Video script",
      description: "Outline a short video with a hook and closing CTA.",
    },
    image: {
      label: "Image prompt",
      description: "Build a detailed prompt for an image-generation tool.",
    },
    translation: {
      label: "Translation brief",
      description: "Prepare source text and target-language instructions.",
    },
    plan: { label: "Content plan", description: "Create a simple seven-day publishing plan." },
  },
  fr: {
    social: {
      label: "Publication sociale",
      description: "Rédigez une publication structurée pour vos réseaux sociaux.",
    },
    ad: {
      label: "Texte publicitaire",
      description: "Préparez un message promotionnel clair avec un appel à l'action.",
    },
    video: {
      label: "Script vidéo",
      description: "Structurez une courte vidéo avec une accroche et une conclusion.",
    },
    image: {
      label: "Prompt d'image",
      description: "Créez un prompt détaillé pour un outil de génération d'images.",
    },
    translation: {
      label: "Brief de traduction",
      description: "Préparez le texte source et les consignes de langue cible.",
    },
    plan: {
      label: "Plan de contenu",
      description: "Créez un calendrier simple de publication sur sept jours.",
    },
  },
  rw: {
    social: {
      label: "Ubutumwa bwo ku mbuga",
      description: "Tegura ubutumwa bufite imiterere myiza bwo gushyira ku mbuga nkoranyambaga.",
    },
    ad: {
      label: "Kwamamaza",
      description: "Andika ubutumwa bwo kwamamaza busobanutse bufite icyo usaba umukiriya gukora.",
    },
    video: {
      label: "Inyandiko ya videwo",
      description:
        "Tegura videwo ngufi itangirana n'igitekerezo gikurura abantu ikarangira n'ubutumire.",
    },
    image: {
      label: "Amabwiriza y'ishusho",
      description: "Tegura amabwiriza arambuye yo guha igikoresho gikora amashusho.",
    },
    translation: {
      label: "Ubusabe bw'ubusemuzi",
      description: "Tegura inyandiko y'umwimerere n'amabwiriza y'ururimi ushaka.",
    },
    plan: {
      label: "Gahunda y'ibirimo",
      description: "Tegura gahunda yoroshye y'ibyo gutangaza mu minsi irindwi.",
    },
  },
};

export const Route = createFileRoute("/ai-world-studio")({
  head: () =>
    pageHead(
      "AI World Studio | AI Content Tools",
      "Explore AI World Studio for content ideas, marketing drafts, image prompts and content planning from Rwanda AI Sales Agency.",
      { path: "/ai-world-studio" },
    ),
  component: AIWorldStudio,
});

function AIWorldStudio() {
  const { lang } = useI18n();
  const t = studioCopy[lang];
  const translatedModes = modeCopy[lang];
  const [mode, setMode] = useState<Mode>("social");
  const [business, setBusiness] = useState("");
  const [audience, setAudience] = useState("");
  const [offer, setOffer] = useState("");
  const [tone, setTone] = useState("Friendly and professional");
  const [language, setLanguage] = useState("English");
  const [details, setDetails] = useState("");
  const [copied, setCopied] = useState(false);
  const [generated, setGenerated] = useState("");
  const [generating, setGenerating] = useState(false);
  const [aiError, setAiError] = useState("");

  const output = useMemo(() => {
    const name = business.trim() || "[Business name]";
    const target = audience.trim() || "[Target audience]";
    const product = offer.trim() || "[Product or service]";
    const extra = details.trim() || "[Add key details, benefits, location or dates]";
    const common = `Business: ${name}\nAudience: ${target}\nOffer: ${product}\nLanguage: ${language}\nTone: ${tone}\nDetails: ${extra}`;
    const drafts: Record<Mode, string> = {
      social: `SOCIAL MEDIA POST\n\nCreate an engaging social media post for ${name}.\n\n${common}\n\nStructure: attention-grabbing opening, customer benefit, concise supporting details, and one clear call to action. Include 3 relevant hashtags. Avoid unsupported claims.`,
      ad: `AD COPY BRIEF\n\nWrite 3 distinct ad variations for ${product} from ${name}.\n\n${common}\n\nFor each variation provide: a short headline, primary text, benefit-led description, and a direct call to action. Keep claims truthful and specific.`,
      video: `SHORT VIDEO SCRIPT\n\nWrite a 30–45 second video script for ${name}.\n\n${common}\n\nInclude: 0–3s visual hook, 3–12s problem, 12–30s solution and proof points, final call to action, on-screen text, and simple shot suggestions.`,
      image: `IMAGE GENERATION PROMPT\n\nCreate a professional visual for ${name}.\n\n${common}\n\nDescribe subject, setting, composition, lighting, color palette, camera perspective, mood, and space for optional text. Specify a clean commercial style. Do not include logos or readable text unless supplied by the user.`,
      translation: `TRANSLATION TASK\n\nTranslate the source text below into ${language}. Preserve meaning, names, numbers, prices and formatting. Use a ${tone.toLowerCase()} voice suitable for ${target}. If a phrase is ambiguous, flag it rather than inventing meaning.\n\nSOURCE TEXT:\n${details || "[Paste source text here]"}`,
      plan: `7-DAY CONTENT PLAN\n\nBuild a practical weekly content calendar for ${name}.\n\n${common}\n\nCreate one idea per day. For each include: platform, content format, topic/hook, key message, visual suggestion, and call to action. Balance education, trust, product benefits, customer questions and promotion. Make ideas realistic for a small business.`,
    };
    return drafts[mode];
  }, [mode, business, audience, offer, tone, language, details]);

  async function runAI() {
    setGenerating(true);
    setAiError("");
    setGenerated("");
    const kind =
      mode === "ad"
        ? "Advertisement"
        : mode === "video"
          ? "Video script"
          : mode === "translation"
            ? "Translation"
            : mode === "image"
              ? "Image generation prompt"
              : mode === "plan"
                ? "Seven-day content plan"
                : "Social media post";
    try {
      const result = await generateStudioContent({
        data: {
          kind,
          brief: output.slice(0, 3000),
          audience: audience.trim() || "general customers",
          tone,
          language,
        },
      });
      if (result.ok) {
        setGenerated(result.content);
      } else {
        const errors: Record<Lang, Record<string, string>> = {
          en: {
            not_configured: "AI generation is not configured. Ask the site administrator to configure OpenRouter or Gemini.",
            openrouter_access_denied: "OpenRouter rejected its API key or account access. The administrator should check the key, account limits and model access.",
            gemini_access_denied: "Google Gemini rejected its API key or project access. The administrator should check the key, enabled API and project restrictions.",
            openai_access_denied: "The configured AI provider rejected authentication. The administrator should check its credentials.",
            gateway_access_denied: "The configured AI gateway rejected authentication. The administrator should check its credentials.",
            rate_limited: "Usage limit reached. Please wait one minute and try again.",
            credits: "The AI service has reached its available usage budget. Please try again later.",
            provider_busy: "The AI service is busy. Please wait a moment and try again.",
          },
          fr: {
            not_configured: "La génération IA n'est pas configurée. Demandez à l'administrateur de configurer OpenRouter ou Gemini.",
            openrouter_access_denied: "OpenRouter a refusé la clé API ou l'accès au compte. L'administrateur doit vérifier la clé, les limites du compte et l'accès au modèle.",
            gemini_access_denied: "Google Gemini a refusé la clé API ou l'accès au projet. L'administrateur doit vérifier la clé, l'API activée et les restrictions du projet.",
            openai_access_denied: "Le fournisseur IA configuré a refusé l'authentification. L'administrateur doit vérifier ses identifiants.",
            gateway_access_denied: "La passerelle IA configurée a refusé l'authentification. L'administrateur doit vérifier ses identifiants.",
            rate_limited: "Limite d'utilisation atteinte. Veuillez patienter une minute avant de réessayer.",
            credits: "Le budget disponible du service IA est épuisé. Veuillez réessayer plus tard.",
            provider_busy: "Le service IA est occupé. Veuillez patienter un instant avant de réessayer.",
          },
          rw: {
            not_configured: "Gukoresha AI ntibirategurwa. Saba umuyobozi w'urubuga gushyiraho OpenRouter cyangwa Gemini.",
            openrouter_access_denied: "OpenRouter yanze API key cyangwa uburenganzira bwa konti. Umuyobozi agomba kugenzura key, imikoreshereze ya konti n'uburenganzira bwo gukoresha model.",
            gemini_access_denied: "Google Gemini yanze API key cyangwa uburenganzira bw'umushinga. Umuyobozi agomba kugenzura key, API yafunguwe n'imbogamizi z'umushinga.",
            openai_access_denied: "Serivisi ya AI yashyizweho yanze kwemeza uburenganzira. Umuyobozi agomba kugenzura amakuru yayo yo kwinjira.",
            gateway_access_denied: "AI gateway yashyizweho yanze kwemeza uburenganzira. Umuyobozi agomba kugenzura amakuru yayo yo kwinjira.",
            rate_limited: "Umubare w'ibikorwa wemerewe ugeze ku rugero ntarengwa. Tegereza umunota umwe wongere ugerageze.",
            credits: "Ingengo y'imikoreshereze ya serivisi ya AI irangiye. Ongera ugerageze nyuma.",
            provider_busy: "Serivisi ya AI irahuze. Tegereza gato wongere ugerageze.",
          },
        };
        setAiError(
          errors[lang][result.error] ??
            (lang === "rw"
              ? "AI ntiyashoboye gutanga igisubizo. Ongera ugerageze nyuma."
              : lang === "fr"
                ? "La génération IA a échoué. Veuillez réessayer plus tard."
                : "AI generation could not be completed. Please try again later."),
        );
      }
    } catch {
      setAiError(
        lang === "rw"
          ? "Ntibyashobotse kugera kuri serivisi ya AI. Reba ko winjiye muri konti yawe, wongere ugerageze; ikibazo nikomeza ubaze umuyobozi w'urubuga."
          : lang === "fr"
            ? "Impossible de joindre le service IA. Vérifiez que vous êtes connecté, puis réessayez. Si le problème persiste, contactez l'administrateur du site."
            : "Could not reach the AI service. Check that you are signed in and try again. If the problem continues, contact the site administrator.",
      );
    } finally {
      setGenerating(false);
    }
  }

  async function copyOutput() {
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <>
      <PageHeader title={t.title} subtitle={t.subtitle} />
      <section className="mx-auto grid max-w-6xl gap-6 px-4 py-10 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="space-y-5">
          <div className="rounded-2xl border border-primary/30 bg-primary/5 p-5">
            <div className="flex items-center gap-2 font-semibold text-primary">
              <Sparkles className="size-5" /> {t.workspace}
            </div>
            <p className="mt-2 text-sm text-muted-foreground">{t.workspaceDescription}</p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-5">
            <label className="mb-2 block text-sm font-medium" htmlFor="studio-mode">
              {t.chooseTool}
            </label>
            <div className="grid gap-2 sm:grid-cols-2">
              {modes.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  aria-pressed={mode === item.id}
                  className={`rounded-xl border p-3 text-left transition-colors ${mode === item.id ? "border-primary bg-primary/10" : "border-border hover:border-primary/50"}`}
                >
                  <span className="block text-sm font-semibold">
                    {translatedModes[item.id].label}
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {translatedModes[item.id].description}
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-4 font-semibold">{t.briefTitle}</h2>
            <div className="space-y-3">
              <Field
                label={t.businessName}
                value={business}
                onChange={setBusiness}
                placeholder={t.businessPlaceholder}
              />
              <Field
                label={t.audience}
                value={audience}
                onChange={setAudience}
                placeholder={t.audiencePlaceholder}
              />
              <Field
                label={t.offer}
                value={offer}
                onChange={setOffer}
                placeholder={t.offerPlaceholder}
              />
              <div>
                <label className="mb-1 block text-sm font-medium" htmlFor="studio-language">
                  {t.outputLanguage}
                </label>
                <select
                  id="studio-language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option>English</option>
                  <option>Kinyarwanda</option>
                  <option>French</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium" htmlFor="studio-tone">
                  {t.tone}
                </label>
                <select
                  id="studio-tone"
                  value={tone}
                  onChange={(e) => setTone(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="Friendly and professional">{t.toneOptions.friendly}</option>
                  <option value="Confident and persuasive">{t.toneOptions.confident}</option>
                  <option value="Warm and conversational">{t.toneOptions.warm}</option>
                  <option value="Simple and informative">{t.toneOptions.simple}</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium" htmlFor="studio-details">
                  {mode === "translation" ? t.sourceText : t.extraDetails}
                </label>
                <textarea
                  id="studio-details"
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  rows={4}
                  placeholder={mode === "translation" ? t.sourcePlaceholder : t.detailsPlaceholder}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5 lg:sticky lg:top-24 lg:self-start">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-semibold">{t.creativeBrief}</h2>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={copyOutput}>
                <Copy className="mr-2 size-4" />
                {copied ? t.copied : t.copyBrief}
              </Button>
              <Button size="sm" onClick={runAI} disabled={generating}>
                <Sparkles className="mr-2 size-4" />
                {generating ? t.generating : t.generate}
              </Button>
            </div>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{t.promptNote}</p>
          {aiError && (
            <p
              role="alert"
              className="mt-3 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm"
            >
              {aiError}
            </p>
          )}
          {generated && (
            <div className="mt-4">
              <h3 className="font-semibold">{t.generatedResult}</h3>
              <pre className="mt-2 max-h-[65vh] overflow-auto whitespace-pre-wrap rounded-xl bg-background p-4 text-sm leading-6 text-foreground">
                {generated}
              </pre>
            </div>
          )}
          <pre className="mt-4 max-h-[45vh] overflow-auto whitespace-pre-wrap rounded-xl bg-background p-4 text-sm leading-6 text-foreground">
            {output}
          </pre>
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-border p-3 text-xs text-muted-foreground">
            <WandSparkles className="mt-0.5 size-4 shrink-0 text-primary" />
            <span>{t.securityNote}</span>
          </div>
        </div>
      </section>
    </>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  const id = label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return (
    <div>
      <label className="mb-1 block text-sm font-medium" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
      />
    </div>
  );
}
