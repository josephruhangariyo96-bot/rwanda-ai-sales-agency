import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Copy, Globe2, Megaphone, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/site/PageHeader";
import { generateStudioContent } from "@/lib/ai.functions";
import { CAMPAIGN_COPY } from "@/lib/campaign-centre-dict";
import {
  CAMPAIGN_CHANNELS,
  buildCampaignBrief,
  validateCampaignDraftInput,
} from "@/lib/campaign-centre-input-policy";
import { useI18n } from "@/lib/i18n";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/campaign-centre")({
  head: () =>
    pageHead(
      "AI Global Campaign Centre | Rwanda AI Sales Agency",
      "Prepare multilingual advertising campaigns for Rwanda and international audiences.",
      { path: "/campaign-centre" },
    ),
  component: CampaignCentre,
});

const defaultChannels = ["Facebook", "Instagram", "WhatsApp Business"];
const languageValues = ["English", "French", "Kinyarwanda"] as const;
const toneValues = [
  "Friendly and persuasive",
  "Professional and informative",
  "Confident and concise",
  "Warm and community-focused",
] as const;

function CampaignCentre() {
  const { lang } = useI18n();
  const copy = CAMPAIGN_COPY[lang];
  const [business, setBusiness] = useState("");
  const [offer, setOffer] = useState("");
  const [audience, setAudience] = useState("");
  const [market, setMarket] = useState("Rwanda and worldwide");
  const [language, setLanguage] = useState<(typeof languageValues)[number]>(
    lang === "rw" ? "Kinyarwanda" : lang === "fr" ? "French" : "English",
  );
  const [tone, setTone] = useState<(typeof toneValues)[number]>(toneValues[0]);
  const [channels, setChannels] = useState<string[]>(defaultChannels);
  const [details, setDetails] = useState("");
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const toggleChannel = (channel: string) => {
    setChannels((current) =>
      current.includes(channel)
        ? current.filter((item) => item !== channel)
        : [...current, channel],
    );
  };

  async function createCampaignDraft() {
    setError("");
    setDraft("");
    setCopied(false);
    const campaignInput = {
      business,
      offer,
      audience,
      market,
      language,
      tone,
      channels,
      details,
    };
    const validationErrors = validateCampaignDraftInput(campaignInput);
    if (validationErrors.length) {
      setError(copy.invalid);
      return;
    }

    setBusy(true);
    try {
      const result = await generateStudioContent({
        data: {
          kind: "Advertisement",
          language,
          tone,
          audience: audience.normalize("NFC").trim(),
          brief: buildCampaignBrief(campaignInput),
        },
      });
      if (result.ok) {
        setDraft(result.content);
      } else if (result.error === "not_configured") {
        setError(copy.provider);
      } else if (result.error === "rate_limited") {
        setError(copy.rate);
      } else {
        setError(copy.failed);
      }
    } catch {
      setError(copy.signIn);
    } finally {
      setBusy(false);
    }
  }

  async function copyDraft() {
    try {
      await navigator.clipboard.writeText(draft);
      setCopied(true);
    } catch {
      setError(copy.copyError);
    }
  }

  return (
    <>
      <PageHeader title={copy.title} subtitle={copy.subtitle} />
      <main className="mx-auto grid max-w-6xl gap-8 px-4 py-10 lg:grid-cols-[1fr_0.9fr]">
        <section className="space-y-5 rounded-2xl border bg-card p-5 sm:p-7">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-primary/10 p-3 text-primary">
              <Megaphone className="size-6" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-xl font-semibold">{copy.buildTitle}</h2>
              <p className="text-sm text-muted-foreground">{copy.buildHint}</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="campaign-business">{copy.business}</Label>
              <Input
                id="campaign-business"
                maxLength={120}
                value={business}
                onChange={(event) => setBusiness(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="campaign-market">{copy.market}</Label>
              <Input
                id="campaign-market"
                maxLength={120}
                value={market}
                onChange={(event) => setMarket(event.target.value)}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="campaign-offer">{copy.offer}</Label>
              <Input
                id="campaign-offer"
                maxLength={500}
                value={offer}
                onChange={(event) => setOffer(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="campaign-audience">{copy.audience}</Label>
              <Input
                id="campaign-audience"
                maxLength={300}
                value={audience}
                onChange={(event) => setAudience(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="campaign-language">{copy.language}</Label>
              <select
                id="campaign-language"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={language}
                onChange={(event) =>
                  setLanguage(event.target.value as (typeof languageValues)[number])
                }
              >
                <option value="English">{copy.langEnglish}</option>
                <option value="French">{copy.langFrench}</option>
                <option value="Kinyarwanda">{copy.langKinyarwanda}</option>
              </select>
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="campaign-details">{copy.details}</Label>
              <Textarea
                id="campaign-details"
                rows={4}
                maxLength={1500}
                value={details}
                onChange={(event) => setDetails(event.target.value)}
                placeholder={copy.detailsPlaceholder}
              />
            </div>
          </div>
          <fieldset className="space-y-3">
            <legend className="font-medium">{copy.channels}</legend>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {CAMPAIGN_CHANNELS.map((channel) => (
                <label key={channel} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={channels.includes(channel)}
                    onChange={() => toggleChannel(channel)}
                  />
                  {channel}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="space-y-2">
            <Label htmlFor="campaign-tone">{copy.tone}</Label>
            <select
              id="campaign-tone"
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={tone}
              onChange={(event) => setTone(event.target.value as (typeof toneValues)[number])}
            >
              <option value="Friendly and persuasive">{copy.toneFriendly}</option>
              <option value="Professional and informative">{copy.toneProfessional}</option>
              <option value="Confident and concise">{copy.toneConfident}</option>
              <option value="Warm and community-focused">{copy.toneWarm}</option>
            </select>
          </div>
          <Button onClick={() => void createCampaignDraft()} disabled={busy} className="w-full">
            <Sparkles className="mr-2 size-4" aria-hidden="true" />
            {busy ? copy.generating : copy.generate}
          </Button>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <p className="text-xs text-muted-foreground">{copy.aiNotice}</p>
        </section>
        <aside className="space-y-5">
          <section className="rounded-2xl border bg-card p-5 sm:p-7">
            <div className="flex items-center gap-2">
              <Globe2 className="size-5 text-primary" aria-hidden="true" />
              <h2 className="text-lg font-semibold">{copy.reachTitle}</h2>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">{copy.reachBody}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {CAMPAIGN_CHANNELS.map((channel) => (
                <span key={channel} className="rounded-full border px-3 py-1 text-xs">
                  {channel}
                </span>
              ))}
            </div>
          </section>
          <section className="rounded-2xl border bg-card p-5 sm:p-7">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-5 text-primary" aria-hidden="true" />
              <h2 className="text-lg font-semibold">{copy.publishingTitle}</h2>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">{copy.publishingBody}</p>
            <p className="mt-3 text-sm font-medium">{copy.safety}</p>
            <p className="mt-3 text-xs text-muted-foreground">{copy.noSpend}</p>
          </section>
          {draft && (
            <section className="space-y-3 rounded-2xl border bg-card p-5 sm:p-7">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold">{copy.draftTitle}</h2>
                <Button variant="outline" size="sm" onClick={() => void copyDraft()}>
                  <Copy className="mr-2 size-4" aria-hidden="true" />
                  {copied ? copy.copied : copy.copy}
                </Button>
              </div>
              <Textarea aria-label={copy.draftTitle} readOnly rows={16} value={draft} />
              <p className="text-xs text-muted-foreground">{copy.draftOnly}</p>
            </section>
          )}
          <section className="space-y-3 rounded-2xl border border-primary/30 bg-card p-5 sm:p-7">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-5 text-primary" aria-hidden="true" />
              <h2 className="text-lg font-semibold">{copy.paymentsTitle}</h2>
            </div>
            <p className="text-sm text-muted-foreground">{copy.paymentsBody}</p>
            <ol className="list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
              {copy.paymentSteps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <p className="text-sm font-medium">{copy.paymentVerify}</p>
            <div className="flex flex-wrap gap-3">
              <Button asChild>
                <Link to="/brief">{copy.requestQuote}</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/pay">{copy.paymentPortal}</Link>
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">{copy.portalNote}</p>
          </section>
          <p className="text-sm text-muted-foreground">
            {copy.supportPrompt}{" "}
            <Link className="text-primary underline" to="/business-hub">
              {copy.supportLink}
            </Link>
          </p>
        </aside>
      </main>
    </>
  );
}
