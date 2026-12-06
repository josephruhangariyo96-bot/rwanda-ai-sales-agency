import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Copy, Sparkles, WandSparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/site/PageHeader";
import { pageHead } from "@/lib/seo";
import { generateStudioContent } from "@/lib/ai.functions";

type Mode = "social" | "ad" | "video" | "image" | "translation" | "plan";
const modes: { id: Mode; label: string; description: string }[] = [
  { id: "social", label: "Social post", description: "Create a structured post for your social channels." },
  { id: "ad", label: "Ad copy", description: "Draft a clear promotional message and call to action." },
  { id: "video", label: "Video script", description: "Outline a short video with a hook and closing CTA." },
  { id: "image", label: "Image prompt", description: "Build a detailed prompt for an image-generation tool." },
  { id: "translation", label: "Translation brief", description: "Prepare source text and target-language instructions." },
  { id: "plan", label: "Content plan", description: "Create a simple seven-day publishing plan." },
];

export const Route = createFileRoute("/ai-world-studio")({
  head: () => pageHead("AI World Studio | AI Content Tools", "Explore AI World Studio for content ideas, marketing drafts, image prompts and content planning from Rwanda AI Sales Agency.", { path: "/ai-world-studio" }),
  component: AIWorldStudio,
});

function AIWorldStudio() {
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
    const kind = mode === "ad" ? "Advertisement" : mode === "video" ? "Video script" : mode === "translation" ? "Translation" : mode === "image" ? "Image generation prompt" : mode === "plan" ? "Seven-day content plan" : "Social media post";
    try {
      const result = await generateStudioContent({ data: { kind, brief: output.slice(0, 3000), audience: audience.trim() || "general customers", tone, language } });
      if (result.ok) setGenerated(result.content);
      else if (result.error === "not_configured") setAiError("AI generation is not configured. The site administrator must configure at least one server-side provider: OpenRouter or Gemini.");
      else if (result.error === "openrouter_access_denied") setAiError("OpenRouter rejected its API key or account access. The administrator should check the OpenRouter key, account limits and model access.");
      else if (result.error === "gemini_access_denied") setAiError("Google Gemini rejected its API key or project access. The administrator should check the Gemini API key, enabled API and project restrictions.");
      else if (result.error === "openai_access_denied" || result.error === "gateway_access_denied") setAiError("The configured AI provider rejected authentication. The administrator should check the credentials for the provider in use.");
      else if (result.error === "rate_limited") setAiError("Usage limit reached. Please wait one minute and try again.");
      else if (result.error === "credits") setAiError("The AI service has reached its available usage budget. Please try again later.");
      else if (result.error === "provider_busy") setAiError("The AI service is busy. Please wait a moment and try again.");
      else setAiError("AI generation could not be completed. Please try again later.");
    } catch {
      setAiError("Please sign in and try again. If the problem continues, contact the site administrator.");
    } finally { setGenerating(false); }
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
      <PageHeader title="AI World Studio" subtitle="Your practical workspace for planning, drafting and preparing better business content." />
      <section className="mx-auto grid max-w-6xl gap-6 px-4 py-10 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="space-y-5">
          <div className="rounded-2xl border border-primary/30 bg-primary/5 p-5">
            <div className="flex items-center gap-2 font-semibold text-primary"><Sparkles className="size-5" /> Studio workspace</div>
            <p className="mt-2 text-sm text-muted-foreground">Create social posts, ads, video scripts, image prompts, translations and weekly content plans with AI-powered writing.</p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-5">
            <label className="mb-2 block text-sm font-medium" htmlFor="studio-mode">Choose a tool</label>
            <div className="grid gap-2 sm:grid-cols-2">
              {modes.map((item) => (
                <button key={item.id} type="button" onClick={() => setMode(item.id)} aria-pressed={mode === item.id} className={`rounded-xl border p-3 text-left transition-colors ${mode === item.id ? "border-primary bg-primary/10" : "border-border hover:border-primary/50"}`}>
                  <span className="block text-sm font-semibold">{item.label}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">{item.description}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-4 font-semibold">Your business brief</h2>
            <div className="space-y-3">
              <Field label="Business name" value={business} onChange={setBusiness} placeholder="e.g. Kigali Fashion House" />
              <Field label="Target audience" value={audience} onChange={setAudience} placeholder="e.g. Young professionals in Kigali" />
              <Field label="Product or service" value={offer} onChange={setOffer} placeholder="What are you promoting?" />
              <div>
                <label className="mb-1 block text-sm font-medium" htmlFor="studio-language">Output language</label>
                <select id="studio-language" value={language} onChange={(e) => setLanguage(e.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                  <option>English</option><option>Kinyarwanda</option><option>French</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium" htmlFor="studio-tone">Tone</label>
                <select id="studio-tone" value={tone} onChange={(e) => setTone(e.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                  <option>Friendly and professional</option><option>Confident and persuasive</option><option>Warm and conversational</option><option>Simple and informative</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium" htmlFor="studio-details">{mode === "translation" ? "Source text" : "Extra details"}</label>
                <textarea id="studio-details" value={details} onChange={(e) => setDetails(e.target.value)} rows={4} placeholder={mode === "translation" ? "Paste the text to translate..." : "Add benefits, prices, location, dates or other context..."} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
              </div>
            </div>
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5 lg:sticky lg:top-24 lg:self-start">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-semibold">Your creative brief</h2>
            <div className="flex gap-2"><Button size="sm" variant="outline" onClick={copyOutput}><Copy className="mr-2 size-4" />{copied ? "Copied" : "Copy brief"}</Button><Button size="sm" onClick={runAI} disabled={generating}><Sparkles className="mr-2 size-4" />{generating ? "Generating..." : "Generate with AI"}</Button></div>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">This is a structured prompt/brief, not a claim that an AI model has generated final content.</p>
          {aiError && <p role="alert" className="mt-3 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm">{aiError}</p>}{generated && <div className="mt-4"><h3 className="font-semibold">AI-generated result</h3><pre className="mt-2 max-h-[65vh] overflow-auto whitespace-pre-wrap rounded-xl bg-background p-4 text-sm leading-6 text-foreground">{generated}</pre></div>}<pre className="mt-4 max-h-[45vh] overflow-auto whitespace-pre-wrap rounded-xl bg-background p-4 text-sm leading-6 text-foreground">{output}</pre>
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-border p-3 text-xs text-muted-foreground">
            <WandSparkles className="mt-0.5 size-4 shrink-0 text-primary" />
            <span>AI requests are processed securely on the server. Do not submit passwords, private customer data or other sensitive information.</span>
          </div>
        </div>
      </section>
    </>
  );
}

function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (value: string) => void; placeholder: string }) {
  const id = label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return <div><label className="mb-1 block text-sm font-medium" htmlFor={id}>{label}</label><input id={id} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></div>;
}
