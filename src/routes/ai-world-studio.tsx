import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { AudioLines, Copy, Download, History, Sparkles, WandSparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/site/PageHeader";
import { pageHead } from "@/lib/seo";
import {
  generateStudioAudio,
  generateStudioContent,
  getStudioGenerationHistory,
} from "@/lib/ai.functions";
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
      label: "Video production pack",
      description: "Create a timed script, storyboard, shot list, captions and editing plan.",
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
      label: "Pack de production vidéo",
      description:
        "Créez un script minuté, un storyboard, des plans, des sous-titres et un plan de montage.",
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
      label: "Gahunda yuzuye ya videwo",
      description:
        "Kora script ifite ibihe, storyboard, urutonde rw'amashusho, amagambo agaragara na gahunda yo kuyitunganya.",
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
  const [generationSaved, setGenerationSaved] = useState<boolean | null>(null);
  const [generating, setGenerating] = useState(false);
  const [aiError, setAiError] = useState("");
  const loadGenerationHistory = useServerFn(getStudioGenerationHistory);
  const [historyItems, setHistoryItems] = useState<
    {
      id: string;
      kind: string;
      brief: string;
      language: string;
      content: string;
      created_at: string;
    }[]
  >([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const generateAudio = useServerFn(generateStudioAudio);
  const [audioText, setAudioText] = useState("");
  const [audioVoice, setAudioVoice] = useState("Kore");
  const [audioStyle, setAudioStyle] = useState("Clear, warm, natural narration.");
  const [audioBase64, setAudioBase64] = useState("");
  const [audioMimeType, setAudioMimeType] = useState("audio/wav");
  const [audioBusy, setAudioBusy] = useState(false);
  const [audioMessage, setAudioMessage] = useState("");

  const output = useMemo(() => {
    const name = business.trim() || "[Business name]";
    const target = audience.trim() || "[Target audience]";
    const product = offer.trim() || "[Product or service]";
    const extra = details.trim() || "[Add key details, benefits, location or dates]";
    const common = `Business: ${name}\nAudience: ${target}\nOffer: ${product}\nLanguage: ${language}\nTone: ${tone}\nDetails: ${extra}`;
    const drafts: Record<Mode, string> = {
      social: `SOCIAL MEDIA POST\n\nCreate an engaging social media post for ${name}.\n\n${common}\n\nStructure: attention-grabbing opening, customer benefit, concise supporting details, and one clear call to action. Include 3 relevant hashtags. Avoid unsupported claims.`,
      ad: `AD COPY BRIEF\n\nWrite 3 distinct ad variations for ${product} from ${name}.\n\n${common}\n\nFor each variation provide: a short headline, primary text, benefit-led description, and a direct call to action. Keep claims truthful and specific.`,
      video: `VIDEO PRODUCTION PACK\n\nCreate a complete short-form video production pack for ${name}.\n\n${common}\n\nDefault duration: 30–60 seconds unless the brief says otherwise. Include: concept and audience promise; 3 title options; a powerful first-3-second hook; timed scene-by-scene storyboard; exact natural spoken script; shot list and B-roll; on-screen captions; sound mood cues; editing/pacing notes; thumbnail/image prompt; platform caption, honest CTA and relevant hashtags. Keep production practical for a phone creator. Do not invent results, testimonials, product facts or guarantees. This is a script and production plan, not a rendered video file.`,
      image: `IMAGE GENERATION PROMPT\n\nCreate a professional visual for ${name}.\n\n${common}\n\nDescribe subject, setting, composition, lighting, color palette, camera perspective, mood, and space for optional text. Specify a clean commercial style. Do not include logos or readable text unless supplied by the user.`,
      translation: `TRANSLATION TASK\n\nTranslate the source text below into ${language}. Preserve meaning, names, numbers, prices and formatting. Use a ${tone.toLowerCase()} voice suitable for ${target}. If a phrase is ambiguous, flag it rather than inventing meaning.\n\nSOURCE TEXT:\n${details || "[Paste source text here]"}`,
      plan: `7-DAY CONTENT PLAN\n\nBuild a practical weekly content calendar for ${name}.\n\n${common}\n\nCreate one idea per day. For each include: platform, content format, topic/hook, key message, visual suggestion, and call to action. Balance education, trust, product benefits, customer questions and promotion. Make ideas realistic for a small business.`,
    };
    return drafts[mode];
  }, [mode, business, audience, offer, tone, language, details]);

  async function loadHistory() {
    setHistoryLoading(true);
    setHistoryError("");
    try {
      const result = await loadGenerationHistory({ data: { limit: 20 } });
      if (result.ok) setHistoryItems(result.items);
      else
        setHistoryError(
          lang === "rw"
            ? "Amateka ntiyashoboye gufunguka. Ongera ugerageze."
            : lang === "fr"
              ? "Impossible de charger l'historique. Réessayez."
              : "Could not load saved history. Please try again.",
        );
    } catch {
      setHistoryError(
        lang === "rw"
          ? "Habaye ikibazo mu gufungura amateka."
          : lang === "fr"
            ? "Une erreur est survenue lors du chargement."
            : "An error occurred while loading history.",
      );
    } finally {
      setHistoryLoading(false);
    }
  }

  async function runAI() {
    setGenerating(true);
    setAiError("");
    setGenerated("");
    setGenerationSaved(null);
    const kind =
      mode === "ad"
        ? "Advertisement"
        : mode === "video"
          ? "Video production pack"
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
        setGenerationSaved(result.saved);
      } else if (result.error === "not_configured")
        setAiError(
          "AI generation is not configured. The site administrator must configure at least one server-side provider: OpenRouter or Gemini.",
        );
      else if (result.error === "openrouter_access_denied")
        setAiError(
          "OpenRouter rejected its API key or account access. The administrator should check the OpenRouter key, account limits and model access.",
        );
      else if (result.error === "gemini_access_denied")
        setAiError(
          "Google Gemini rejected its API key or project access. The administrator should check the Gemini API key, enabled API and project restrictions.",
        );
      else if (result.error === "openai_access_denied" || result.error === "gateway_access_denied")
        setAiError(
          "The configured AI provider rejected authentication. The administrator should check the credentials for the provider in use.",
        );
      else if (result.error === "rate_limited")
        setAiError("Usage limit reached. Please wait one minute and try again.");
      else if (result.error === "credits")
        setAiError(
          "The AI service has reached its available usage budget. Please try again later.",
        );
      else if (result.error === "provider_busy")
        setAiError("The AI service is busy. Please wait a moment and try again.");
      else setAiError("AI generation could not be completed. Please try again later.");
    } catch {
      setAiError(
        "Please sign in and try again. If the problem continues, contact the site administrator.",
      );
    } finally {
      setGenerating(false);
    }
  }

  async function makeVoiceover() {
    setAudioMessage("");
    setAudioBase64("");
    if (audioText.trim().length < 3) {
      setAudioMessage("Enter at least three characters of narration text.");
      return;
    }
    setAudioBusy(true);
    try {
      const result = await generateAudio({
        data: {
          text: audioText,
          voice: audioVoice as
            "Kore" | "Puck" | "Charon" | "Aoede" | "Leda" | "Orus" | "Zephyr" | "Fenrir",
          style: audioStyle,
        },
      });
      if (result.ok) {
        setAudioBase64(result.audioBase64);
        setAudioMimeType(result.mimeType);
      } else if (result.error === "not_configured") {
        setAudioMessage("Gemini text-to-speech is not configured by the site administrator.");
      } else if (result.error === "rate_limited") {
        setAudioMessage("The AI request limit has been reached. Wait and try again.");
      } else if (result.error === "credits") {
        setAudioMessage("The AI provider has reached its available quota or budget.");
      } else if (result.error === "gemini_access_denied") {
        setAudioMessage(
          "Gemini rejected the request. The administrator should check API and TTS model access.",
        );
      } else {
        setAudioMessage("Voice-over generation could not be completed. Please try again later.");
      }
    } catch {
      setAudioMessage(
        "Please sign in and try again. If the problem continues, contact the site administrator.",
      );
    } finally {
      setAudioBusy(false);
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
              {generationSaved !== null && (
                <p
                  role="status"
                  className={`mt-2 rounded-lg border p-3 text-sm ${generationSaved ? "border-primary/30 bg-primary/5 text-foreground" : "border-destructive/40 bg-destructive/5 text-foreground"}`}
                >
                  {generationSaved
                    ? lang === "rw"
                      ? "Igisubizo cyabitswe muri konti yawe."
                      : lang === "fr"
                        ? "Le résultat a été enregistré dans votre compte."
                        : "Your result was saved to your account."
                    : lang === "rw"
                      ? "Igisubizo kirahari, ariko kubika byanze. Ongera ugerageze nyuma."
                      : lang === "fr"
                        ? "Le résultat est disponible, mais son enregistrement a échoué. Réessayez plus tard."
                        : "Your result is available, but saving failed. Please try again later."}
                </p>
              )}
              <pre className="mt-2 max-h-[65vh] overflow-auto whitespace-pre-wrap rounded-xl bg-background p-4 text-sm leading-6 text-foreground">
                {generated}
              </pre>
            </div>
          )}
          <div className="mt-5 border-t border-border pt-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-semibold">
                  {lang === "rw"
                    ? "Amateka y'ibihangano"
                    : lang === "fr"
                      ? "Historique des créations"
                      : "Saved generation history"}
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  {lang === "rw"
                    ? "Reba ibisubizo 20 uheruka kubika."
                    : lang === "fr"
                      ? "Consultez vos 20 dernières créations enregistrées."
                      : "View your 20 most recently saved results."}
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={loadHistory} disabled={historyLoading}>
                <History className="mr-2 size-4" />
                {historyLoading
                  ? lang === "rw"
                    ? "Birafunguka..."
                    : lang === "fr"
                      ? "Chargement..."
                      : "Loading..."
                  : lang === "rw"
                    ? "Fungura amateka"
                    : lang === "fr"
                      ? "Charger l'historique"
                      : "Load history"}
              </Button>
            </div>
            {historyError && (
              <p role="alert" className="mt-3 text-sm text-destructive">
                {historyError}
              </p>
            )}
            {historyItems.length > 0 && (
              <ul className="mt-3 space-y-2">
                {historyItems.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setGenerated(item.content);
                        setGenerationSaved(true);
                      }}
                      className="w-full rounded-lg border border-border p-3 text-left transition-colors hover:bg-muted/50"
                    >
                      <span className="block text-sm font-medium">{item.kind}</span>
                      <span className="mt-1 block line-clamp-2 text-xs text-muted-foreground">
                        {item.brief}
                      </span>
                      <span className="mt-2 block text-xs text-muted-foreground">
                        {new Date(item.created_at).toLocaleString(
                          lang === "rw" ? "rw-RW" : lang === "fr" ? "fr-FR" : "en-US",
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {historyItems.length === 0 && !historyLoading && !historyError && (
              <p className="mt-3 text-xs text-muted-foreground">
                {lang === "rw"
                  ? "Kanda 'Fungura amateka' urebe ibyo wabitse."
                  : lang === "fr"
                    ? "Chargez l'historique pour voir vos créations."
                    : "Load history to view your saved generations."}
              </p>
            )}
          </div>
          <pre className="mt-4 max-h-[45vh] overflow-auto whitespace-pre-wrap rounded-xl bg-background p-4 text-sm leading-6 text-foreground">
            {output}
          </pre>
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-border p-3 text-xs text-muted-foreground">
            <WandSparkles className="mt-0.5 size-4 shrink-0 text-primary" />
            <span>{t.securityNote}</span>
          </div>
        </div>
      </section>
      <section className="mx-auto grid max-w-6xl gap-6 px-4 pb-10 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-5 sm:p-7">
          <div className="flex items-center gap-2">
            <AudioLines className="size-5 text-primary" />
            <h2 className="text-xl font-bold">
              {lang === "rw"
                ? "AI ijwi risoma inyandiko"
                : lang === "fr"
                  ? "Voix off IA"
                  : "AI voice-over"}
            </h2>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            {lang === "rw"
              ? "Hindura inyandiko yawe ijwi ushobora kumva no gukuramo."
              : lang === "fr"
                ? "Transformez votre texte en narration audio à écouter et télécharger."
                : "Turn your script into audio narration you can preview and download."}
          </p>
          <label className="mt-4 block text-sm font-medium" htmlFor="studio-voice-text">
            {lang === "rw"
              ? "Inyandiko izasomwa"
              : lang === "fr"
                ? "Texte à lire"
                : "Narration text"}
          </label>
          <textarea
            id="studio-voice-text"
            value={audioText}
            onChange={(event) => setAudioText(event.target.value.slice(0, 700))}
            rows={5}
            maxLength={700}
            className="mt-1.5 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            placeholder={
              lang === "rw"
                ? "Andika amagambo ushaka ko ijwi risoma..."
                : lang === "fr"
                  ? "Saisissez le texte à narrer..."
                  : "Enter the text you want narrated..."
            }
          />
          <p className="mt-1 text-xs text-muted-foreground">{audioText.length}/700</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block text-sm font-medium">
              {lang === "rw" ? "Ijwi" : lang === "fr" ? "Voix" : "Voice"}
              <select
                className="mt-1.5 h-11 w-full rounded-md border border-input bg-background px-3"
                value={audioVoice}
                onChange={(event) => setAudioVoice(event.target.value)}
              >
                {["Kore", "Puck", "Charon", "Aoede", "Leda", "Orus", "Zephyr", "Fenrir"].map(
                  (voice) => (
                    <option key={voice} value={voice}>
                      {voice}
                    </option>
                  ),
                )}
              </select>
            </label>
            <label className="block text-sm font-medium">
              {lang === "rw"
                ? "Uburyo ijwi rivugamo"
                : lang === "fr"
                  ? "Style de narration"
                  : "Delivery style"}
              <input
                className="mt-1.5 h-11 w-full rounded-md border border-input bg-background px-3"
                maxLength={240}
                value={audioStyle}
                onChange={(event) => setAudioStyle(event.target.value)}
              />
            </label>
          </div>
          <Button
            className="mt-4 w-full"
            disabled={audioBusy || audioText.trim().length < 3}
            onClick={makeVoiceover}
          >
            <AudioLines className="mr-2 size-4" />
            {audioBusy
              ? lang === "rw"
                ? "Birimo gukora..."
                : lang === "fr"
                  ? "Génération..."
                  : "Generating..."
              : lang === "rw"
                ? "Kora ijwi ukoresheje AI"
                : lang === "fr"
                  ? "Générer la voix IA"
                  : "Generate AI voice-over"}
          </Button>
          {audioMessage && (
            <p
              role="alert"
              className="mt-3 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm"
            >
              {audioMessage}
            </p>
          )}
        </div>
        <div className="rounded-2xl border border-border bg-card p-5 sm:p-7">
          <h2 className="text-xl font-bold">
            {lang === "rw"
              ? "Ijwi wakoze"
              : lang === "fr"
                ? "Votre narration"
                : "Your generated narration"}
          </h2>
          {audioBase64 ? (
            <div className="mt-5 space-y-4">
              <audio
                className="w-full"
                controls
                src={"data:" + audioMimeType + ";base64," + audioBase64}
              />
              <a
                className="inline-flex items-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
                href={"data:" + audioMimeType + ";base64," + audioBase64}
                download="ai-world-studio-voiceover.wav"
              >
                <Download className="mr-2 size-4" />
                {lang === "rw" ? "Kuramo ijwi" : lang === "fr" ? "Télécharger" : "Download audio"}
              </a>
            </div>
          ) : (
            <p className="mt-4 rounded-xl bg-muted/60 p-4 text-sm text-muted-foreground">
              {lang === "rw"
                ? "Ijwi wakoze rizagaragara hano."
                : lang === "fr"
                  ? "L’aperçu audio apparaîtra ici après la génération."
                  : "Your audio preview will appear here after generation."}
            </p>
          )}
          <p className="mt-6 text-xs text-muted-foreground">
            {lang === "rw"
              ? "Bisaba Gemini API key ifite uburenganzira bwa TTS. Hashobora kubaho imipaka cyangwa ikiguzi. Amajwi ntabikwa muri konti."
              : lang === "fr"
                ? "Nécessite une clé Gemini avec accès TTS. Des quotas ou frais du fournisseur peuvent s’appliquer. L’audio n’est pas enregistré dans le compte."
                : "Requires a Gemini API key with TTS access. Provider quotas or charges may apply. Audio is not saved to the account."}
          </p>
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
