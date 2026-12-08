import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { generateStudioAudio, generateStudioContent } from "@/lib/ai.functions";
import {
  AudioLines,
  CalendarDays,
  Check,
  Copy,
  Download,
  Image,
  Lightbulb,
  PenLine,
  Sparkles,
  Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/studio")({
  head: () =>
    pageHead(
      "AI Content Workspace & Prompt Tools",
      "Use editable writing templates, a content calendar and image-prompt tools for practical small-business marketing.",
      { path: "/studio" },
    ),
  component: Studio,
});

type Tool = "writer" | "calendar" | "image" | "media";
const examples = [
  {
    title: "Social media post",
    text: "Write a friendly social media post introducing [business/product]. Highlight [main benefit], include a clear call to action, and keep it concise.",
  },
  {
    title: "Product description",
    text: "Describe [product] for [target customer]. Explain its key benefits: [benefits]. Use clear, trustworthy language and finish with a call to action.",
  },
  {
    title: "Advertisement",
    text: "Create three short ad variations for [offer] aimed at [audience]. Focus on [customer problem] and the benefit of [solution]. Avoid exaggerated claims.",
  },
  {
    title: "Video script",
    text: "Create a 30-second video script about [topic] for [audience]. Start with a strong hook, give three useful points, and end with a call to action.",
  },
  {
    title: "Customer email",
    text: "Draft a polite email to [customer] about [subject]. Keep it clear, helpful and professional. Include the next step: [action].",
  },
];

function Studio() {
  const [tool, setTool] = useState<Tool>("writer");
  const [kind, setKind] = useState(examples[0].title);
  const [brief, setBrief] = useState("");
  const [audience, setAudience] = useState("");
  const [tone, setTone] = useState("Friendly and professional");
  const [language, setLanguage] = useState("English");
  const [draft, setDraft] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiMessage, setAiMessage] = useState("");
  const generateContent = useServerFn(generateStudioContent);
  const [imageSubject, setImageSubject] = useState("");
  const [imageStyle, setImageStyle] = useState("Modern, clean commercial photography");
  const [imageRatio, setImageRatio] = useState("1:1");
  const [saved, setSaved] = useState<string[]>([]);
  const [post, setPost] = useState("");
  const [date, setDate] = useState("");
  const [audioText, setAudioText] = useState("");
  const [audioVoice, setAudioVoice] = useState("Kore");
  const [audioStyle, setAudioStyle] = useState("Clear, warm, natural narration.");
  const [audioBase64, setAudioBase64] = useState("");
  const [audioBusy, setAudioBusy] = useState(false);
  const [audioMessage, setAudioMessage] = useState("");
  const generateAudio = useServerFn(generateStudioAudio);

  const prompt = useMemo(() => {
    const template = examples.find((item) => item.title === kind)?.text ?? examples[0].text;
    return `Language: ${language}. Tone: ${tone}. Audience: ${audience || "[define your audience]"}. Brief: ${brief || "[describe your offer]"}. Task: ${template}`;
  }, [audience, brief, kind, language, tone]);

  async function makeAIDraft() {
    setAiMessage("");
    if (brief.trim().length < 3) {
      setAiMessage("Please describe your product or topic in at least 3 characters.");
      return;
    }
    setAiBusy(true);
    try {
      const result = await generateContent({
        data: {
          kind: kind as
            | "Social media post"
            | "Product description"
            | "Advertisement"
            | "Video script"
            | "Customer email",
          brief,
          audience,
          tone,
          language: language as "English" | "French" | "Kinyarwanda",
        },
      });
      if (result.ok) setDraft(result.content);
      else if (result.error === "not_configured") {
        setAiMessage(
          "AI generation is not configured. The site owner must add at least one server-side provider key (OpenRouter, Gemini, OpenAI or Vercel AI Gateway) in Vercel and redeploy.",
        );
      } else if (result.error === "openrouter_access_denied") {
        setAiMessage(
          "OpenRouter rejected the configured API key or account access. The site owner should check the OpenRouter key, account limits and model access in the OpenRouter dashboard.",
        );
      } else if (result.error === "gemini_access_denied") {
        setAiMessage(
          "Google Gemini rejected the configured API key or project access. The site owner should check the Gemini API key, enabled API and project restrictions in Google AI Studio / Google Cloud.",
        );
      } else if (
        result.error === "openai_access_denied" ||
        result.error === "gateway_access_denied"
      ) {
        setAiMessage(
          "The configured AI provider rejected authentication. The site owner should check the matching provider credentials and permissions.",
        );
      } else if (result.error === "rate_limited") {
        setAiMessage(
          "You have reached the current limit of 5 AI requests per minute. Please wait and try again.",
        );
      } else if (result.error === "credits") {
        setAiMessage(
          "The AI Gateway account has insufficient credits or budget. The site owner must check the Vercel AI Gateway billing and budget.",
        );
      } else if (result.error === "provider_busy") {
        setAiMessage(
          "The AI provider is busy or rate-limited. Please wait a moment and try again.",
        );
      } else if (result.error === "provider_timeout") {
        setAiMessage("The AI provider took too long to respond. Please try again.");
      } else if (result.error === "empty_response") {
        setAiMessage("The AI provider returned an empty response. Please try again.");
      } else {
        setAiMessage(
          "The configured AI providers could not complete the request. The site owner should check the API key, provider access, usage limits and account budget.",
        );
      }
    } catch {
      setAiMessage(
        "Sign in is required for AI generation, or the server is not ready. Please sign in and try again.",
      );
    } finally {
      setAiBusy(false);
    }
  }

  function makeDraft() {
    const subject = brief.trim() || "[add your product, service or topic]";
    const target = audience.trim() || "your customers";
    const opening =
      language === "French" ? "Découvrez" : language === "Kinyarwanda" ? "Menya" : "Discover";
    const closing =
      language === "French"
        ? "Contactez-nous pour en savoir plus."
        : language === "Kinyarwanda"
          ? "Twandikire kugira ngo umenye byinshi."
          : "Message us to learn more.";
    setDraft(
      `${opening} ${subject}.\n\nCreated for ${target}, this ${kind.toLowerCase()} draft is a starting point. Add your real product details, proof and offer before publishing.\n\n${closing}\n\n#YourBusiness #SmallBusiness #CustomerCare`,
    );
  }

  function copy(text: string) {
    void navigator.clipboard?.writeText(text);
  }

  function savePlan() {
    if (!post.trim() || !date) return;
    const entry = `${date} — ${post.trim()}`;
    setSaved((items) => [entry, ...items]);
    setPost("");
    setDate("");
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
      <div className="max-w-3xl">
        <p className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
          <Sparkles className="size-3.5" /> CREATOR WORKSPACE
        </p>
        <h1 className="mt-4 text-3xl font-extrabold sm:text-5xl">AI World Studio</h1>
        <p className="mt-4 text-muted-foreground">
          A practical workspace to prepare marketing content, plan posts and create detailed image
          prompts for your business.
        </p>
      </div>

      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setTool("writer")}
          className={`rounded-2xl border p-4 text-left transition-colors ${tool === "writer" ? "border-primary bg-primary/10" : "border-border bg-card hover:border-primary/50"}`}
        >
          <PenLine className="size-5 text-primary" />
          <span className="mt-3 block font-semibold">Content drafts</span>
          <span className="mt-1 block text-sm text-muted-foreground">
            Social posts, ads, emails and scripts
          </span>
        </button>
        <button
          type="button"
          onClick={() => setTool("calendar")}
          className={`rounded-2xl border p-4 text-left transition-colors ${tool === "calendar" ? "border-primary bg-primary/10" : "border-border bg-card hover:border-primary/50"}`}
        >
          <CalendarDays className="size-5 text-primary" />
          <span className="mt-3 block font-semibold">Content planner</span>
          <span className="mt-1 block text-sm text-muted-foreground">
            Save your upcoming post ideas
          </span>
        </button>
        <button
          type="button"
          onClick={() => setTool("image")}
          className={`rounded-2xl border p-4 text-left transition-colors ${tool === "image" ? "border-primary bg-primary/10" : "border-border bg-card hover:border-primary/50"}`}
        >
          <Image className="size-5 text-primary" />
          <span className="mt-3 block font-semibold">Image prompt builder</span>
          <span className="mt-1 block text-sm text-muted-foreground">
            Prepare prompts for image tools
          </span>
        </button>
        <button
          type="button"
          onClick={() => setTool("media")}
          aria-pressed={tool === "media"}
          className={`rounded-2xl border p-4 text-left transition-colors ${tool === "media" ? "border-primary bg-primary/10" : "border-border bg-card hover:border-primary/50"}`}
        >
          <AudioLines className="size-5 text-primary" />
          <span className="mt-3 block font-semibold">Audio & video studio</span>
          <span className="mt-1 block text-sm text-muted-foreground">
            Create video scripts and AI voice-overs
          </span>
        </button>
      </div>

      {tool === "writer" && (
        <section className="mt-6 grid gap-6 lg:grid-cols-[1fr_1fr]">
          <div className="rounded-2xl border border-border bg-card p-5 sm:p-7">
            <h2 className="text-xl font-bold">Prepare a content draft</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Complete the details to create an editable starter draft.
            </p>
            <div className="mt-5 space-y-4">
              <label className="block text-sm font-medium">
                Content type
                <select
                  className="mt-1.5 h-11 w-full rounded-md border border-input bg-background px-3"
                  value={kind}
                  onChange={(e) => setKind(e.target.value)}
                >
                  {examples.map((item) => (
                    <option key={item.title}>{item.title}</option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-medium">
                What are you promoting?
                <Textarea
                  className="mt-1.5"
                  rows={3}
                  value={brief}
                  onChange={(e) => setBrief(e.target.value)}
                  placeholder="Describe your product, service, offer or topic..."
                />
              </label>
              <label className="block text-sm font-medium">
                Target audience
                <Input
                  className="mt-1.5"
                  value={audience}
                  onChange={(e) => setAudience(e.target.value)}
                  placeholder="e.g. parents in Kigali, online shoppers"
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm font-medium">
                  Tone
                  <select
                    className="mt-1.5 h-11 w-full rounded-md border border-input bg-background px-3"
                    value={tone}
                    onChange={(e) => setTone(e.target.value)}
                  >
                    {[
                      "Friendly and professional",
                      "Confident",
                      "Educational",
                      "Playful",
                      "Luxury",
                    ].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm font-medium">
                  Language
                  <select
                    className="mt-1.5 h-11 w-full rounded-md border border-input bg-background px-3"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                  >
                    {["English", "French", "Kinyarwanda"].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <Button className="w-full" onClick={makeAIDraft} disabled={aiBusy}>
                  <Sparkles className="mr-2 size-4" />{" "}
                  {aiBusy ? "Generating..." : "Generate with AI"}
                </Button>
                <Button className="w-full" variant="outline" onClick={makeDraft}>
                  <Lightbulb className="mr-2 size-4" /> Use starter draft
                </Button>
              </div>
              {aiMessage && (
                <p
                  role="status"
                  className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm text-muted-foreground"
                >
                  {aiMessage}
                </p>
              )}
            </div>
          </div>
          <div className="rounded-2xl border border-border bg-card p-5 sm:p-7">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl font-bold">Your editable draft</h2>
              {draft && (
                <Button size="sm" variant="outline" onClick={() => copy(draft)}>
                  <Copy className="mr-2 size-4" /> Copy
                </Button>
              )}
            </div>
            <Textarea
              className="mt-4 min-h-64"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Your draft will appear here. Edit it before publishing."
            />
            <div className="mt-4 rounded-xl bg-muted/60 p-4 text-sm text-muted-foreground">
              <strong className="text-foreground">AI connection status:</strong> AI generation runs
              securely on the server. It tries Gemini first and OpenRouter as a fallback. Provider
              credentials stay on the server. You must be signed in, and requests are limited to 5
              per minute.
            </div>
            <div className="mt-4 rounded-xl border border-border p-4">
              <p className="text-sm font-semibold">Prompt for an AI provider</p>
              <p className="mt-2 whitespace-pre-wrap text-xs text-muted-foreground">{prompt}</p>
              <Button size="sm" variant="outline" className="mt-3" onClick={() => copy(prompt)}>
                <Copy className="mr-2 size-4" /> Copy prompt
              </Button>
            </div>
          </div>
        </section>
      )}

      {tool === "media" && (
        <section className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-border bg-card p-5 sm:p-7">
            <div className="flex items-center gap-2">
              <Video className="size-5 text-primary" />
              <h2 className="text-xl font-bold">Video script & storyboard</h2>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              Generate a spoken video script in your selected language, then edit it before
              recording or production.
            </p>
            <label className="mt-4 block text-sm font-medium">
              Video topic / product
              <textarea
                className="mt-1.5 min-h-24 w-full rounded-md border border-input bg-background px-3 py-2"
                value={brief}
                onChange={(event) => setBrief(event.target.value)}
                placeholder="Describe the video you want to make..."
              />
            </label>
            <Button
              className="mt-4 w-full"
              disabled={aiBusy || brief.trim().length < 3}
              onClick={async () => {
                setAiMessage("");
                setAiBusy(true);
                try {
                  const result = await generateContent({
                    data: {
                      kind: "Video script",
                      brief,
                      audience: audience || "general customers",
                      tone,
                      language: language as "English" | "French" | "Kinyarwanda",
                    },
                  });
                  if (result.ok) setDraft(result.content);
                  else
                    setAiMessage(
                      result.error === "not_configured"
                        ? "Add GEMINI_API_KEY or OPENROUTER_API_KEY in the server environment to enable AI script generation."
                        : "AI could not complete this script. Check provider access and try again.",
                    );
                } catch {
                  setAiMessage("Sign in is required, or the AI server is not ready.");
                } finally {
                  setAiBusy(false);
                }
              }}
            >
              <Sparkles className="mr-2 size-4" />
              {aiBusy ? "Creating script..." : "Create video script with AI"}
            </Button>
            <label className="mt-4 block text-sm font-medium">
              Editable script
              <textarea
                className="mt-1.5 min-h-48 w-full rounded-md border border-input bg-background px-3 py-2"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Your generated video script will appear here."
              />
            </label>
            <Button
              className="mt-3"
              variant="outline"
              disabled={!draft.trim()}
              onClick={() => copy(draft)}
            >
              <Copy className="mr-2 size-4" />
              Copy script
            </Button>
            <p className="mt-3 text-xs text-muted-foreground">
              This creates a script/storyboard draft, not a rendered AI video. Direct video
              generation needs a Google Cloud Agent Platform project and server-side cloud
              authentication; a Gemini API key alone does not enable Veo/Omni video generation.
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-5 sm:p-7">
            <div className="flex items-center gap-2">
              <AudioLines className="size-5 text-primary" />
              <h2 className="text-xl font-bold">AI voice-over creator</h2>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              Turn your approved text into a downloadable WAV narration using Gemini speech
              generation.
            </p>
            <label className="mt-4 block text-sm font-medium">
              Text to speak
              <textarea
                className="mt-1.5 min-h-36 w-full rounded-md border border-input bg-background px-3 py-2"
                maxLength={3000}
                value={audioText}
                onChange={(event) => setAudioText(event.target.value)}
                placeholder="Paste your video narration, advert, podcast intro or announcement..."
              />
            </label>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="block text-sm font-medium">
                Voice
                <select
                  className="mt-1.5 h-11 w-full rounded-md border border-input bg-background px-3"
                  value={audioVoice}
                  onChange={(event) => setAudioVoice(event.target.value)}
                >
                  {["Kore", "Puck", "Charon", "Aoede", "Leda", "Orus", "Zephyr", "Fenrir"].map(
                    (voice) => (
                      <option key={voice}>{voice}</option>
                    ),
                  )}
                </select>
              </label>
              <label className="block text-sm font-medium">
                Delivery style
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
              onClick={async () => {
                setAudioBusy(true);
                setAudioMessage("");
                setAudioBase64("");
                try {
                  const result = await generateAudio({
                    data: {
                      text: audioText,
                      voice: audioVoice as
                        | "Kore"
                        | "Puck"
                        | "Charon"
                        | "Aoede"
                        | "Leda"
                        | "Orus"
                        | "Zephyr"
                        | "Fenrir",
                      style: audioStyle,
                    },
                  });
                  if (result.ok) setAudioBase64(result.audioBase64);
                  else
                    setAudioMessage(
                      result.error === "not_configured"
                        ? "GEMINI_API_KEY is not configured on the server. Add it in Vercel environment variables and redeploy."
                        : result.error === "rate_limited"
                          ? "You have reached the limit of 5 AI requests per minute. Wait and try again."
                          : "Gemini could not generate audio. Check the API key, TTS model access and usage limits.",
                    );
                } catch {
                  setAudioMessage("Sign in is required, or the audio service is not ready.");
                } finally {
                  setAudioBusy(false);
                }
              }}
            >
              <AudioLines className="mr-2 size-4" />
              {audioBusy ? "Generating audio..." : "Generate AI voice-over"}
            </Button>
            {audioMessage && (
              <p
                role="status"
                className="mt-3 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm"
              >
                {audioMessage}
              </p>
            )}
            {audioBase64 && (
              <div className="mt-4 rounded-xl border border-border p-4">
                <p className="text-sm font-semibold">Your generated narration</p>
                <audio
                  className="mt-3 w-full"
                  controls
                  src={`data:audio/wav;base64,${audioBase64}`}
                />
                <a
                  className="mt-3 inline-flex items-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
                  href={`data:audio/wav;base64,${audioBase64}`}
                  download="ai-world-studio-voiceover.wav"
                >
                  <Download className="mr-2 size-4" />
                  Download WAV
                </a>
              </div>
            )}
            <p className="mt-3 text-xs text-muted-foreground">
              Requires a working Gemini API key with speech-generation access. Audio is returned to
              this browser for playback/download and is not saved to the agency database.
            </p>
          </div>
        </section>
      )}

      {tool === "calendar" && (
        <section className="mt-6 grid gap-6 lg:grid-cols-[1fr_1fr]">
          <div className="rounded-2xl border border-border bg-card p-5 sm:p-7">
            <h2 className="text-xl font-bold">Plan a post</h2>
            <label className="mt-5 block text-sm font-medium">
              Publish date
              <Input
                type="date"
                className="mt-1.5"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
            <label className="mt-4 block text-sm font-medium">
              Post idea
              <Textarea
                className="mt-1.5"
                rows={4}
                value={post}
                onChange={(e) => setPost(e.target.value)}
                placeholder="What will you share with your audience?"
              />
            </label>
            <Button className="mt-4 w-full" onClick={savePlan} disabled={!date || !post.trim()}>
              <Check className="mr-2 size-4" /> Save to planner
            </Button>
          </div>
          <div className="rounded-2xl border border-border bg-card p-5 sm:p-7">
            <h2 className="text-xl font-bold">Upcoming content</h2>
            {saved.length ? (
              <ul className="mt-4 space-y-3">
                {saved.map((item, i) => (
                  <li key={i} className="rounded-xl bg-muted/60 p-3 text-sm">
                    {item}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">
                No posts planned yet. Add your first idea. These entries remain in this browser
                session.
              </p>
            )}
          </div>
        </section>
      )}

      {tool === "image" && (
        <section className="mt-6 grid gap-6 lg:grid-cols-[1fr_1fr]">
          <div className="rounded-2xl border border-border bg-card p-5 sm:p-7">
            <h2 className="text-xl font-bold">Build an image prompt</h2>
            <label className="mt-5 block text-sm font-medium">
              What should the image show?
              <Textarea
                className="mt-1.5"
                rows={3}
                value={imageSubject}
                onChange={(e) => setImageSubject(e.target.value)}
                placeholder="e.g. a local coffee brand product on a bright studio table"
              />
            </label>
            <label className="mt-4 block text-sm font-medium">
              Visual style
              <select
                className="mt-1.5 h-11 w-full rounded-md border border-input bg-background px-3"
                value={imageStyle}
                onChange={(e) => setImageStyle(e.target.value)}
              >
                {[
                  "Modern, clean commercial photography",
                  "Minimal flat illustration",
                  "Premium editorial photography",
                  "Bold 3D render",
                  "Warm lifestyle photography",
                ].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <label className="mt-4 block text-sm font-medium">
              Aspect ratio
              <select
                className="mt-1.5 h-11 w-full rounded-md border border-input bg-background px-3"
                value={imageRatio}
                onChange={(e) => setImageRatio(e.target.value)}
              >
                {["1:1", "4:5", "16:9", "9:16"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="rounded-2xl border border-border bg-card p-5 sm:p-7">
            <h2 className="text-xl font-bold">Ready-to-copy prompt</h2>
            <p className="mt-4 rounded-xl bg-muted/60 p-4 text-sm leading-7">
              {imageSubject.trim()
                ? `Create an original ${imageRatio} image showing ${imageSubject}. Style: ${imageStyle}. Use balanced composition, clear subject focus, professional lighting, polished details and space for optional marketing text. Do not include fake logos or unreadable text.`
                : "Describe your image idea to build a prompt."}
            </p>
            <Button
              className="mt-4"
              variant="outline"
              disabled={!imageSubject.trim()}
              onClick={() =>
                copy(
                  `Create an original ${imageRatio} image showing ${imageSubject}. Style: ${imageStyle}. Use balanced composition, clear subject focus, professional lighting, polished details and space for optional marketing text. Do not include fake logos or unreadable text.`,
                )
              }
            >
              <Copy className="mr-2 size-4" /> Copy image prompt
            </Button>
            <p className="mt-4 text-xs text-muted-foreground">
              This tool prepares a detailed prompt to use in an image-generation service. It does
              not create the image itself.
            </p>
          </div>
        </section>
      )}

      <p className="mt-8 text-xs text-muted-foreground">
        Your content should be checked for accuracy, rights and platform rules before publishing. No
        income or business results are guaranteed.
      </p>
    </main>
  );
}
