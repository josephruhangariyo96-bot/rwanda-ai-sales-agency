import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Copy, Globe2, Megaphone, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/site/PageHeader";
import { generateStudioContent } from "@/lib/ai.functions";
import { useI18n } from "@/lib/i18n";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/campaign-centre")({
  head: () => pageHead(
    "AI Global Campaign Centre | Rwanda AI Sales Agency",
    "Prepare multilingual advertising campaigns for Rwanda and international audiences with AI-assisted copy and channel planning.",
    { path: "/campaign-centre" },
  ),
  component: CampaignCentre,
});

const channelOptions = [
  "Facebook", "Instagram", "TikTok", "LinkedIn", "X", "YouTube",
  "WhatsApp Business", "Email", "Google Ads",
];

function CampaignCentre() {
  const { lang } = useI18n();
  const [business, setBusiness] = useState("");
  const [offer, setOffer] = useState("");
  const [audience, setAudience] = useState("");
  const [market, setMarket] = useState("Rwanda and worldwide");
  const [language, setLanguage] = useState(
    lang === "rw" ? "Kinyarwanda" : lang === "fr" ? "French" : "English",
  );
  const [tone, setTone] = useState("Friendly and persuasive");
  const [channels, setChannels] = useState<string[]>(["Facebook", "Instagram", "WhatsApp Business"]);
  const [details, setDetails] = useState("");
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const toggleChannel = (channel: string) => setChannels((current) =>
    current.includes(channel) ? current.filter((item) => item !== channel) : [...current, channel],
  );

  async function createCampaignDraft() {
    setError("");
    setDraft("");
    if (!business.trim() || !offer.trim() || !audience.trim() || channels.length === 0) {
      setError("Add your business name, offer, target audience and at least one channel.");
      return;
    }
    setBusy(true);
    try {
      const result = await generateStudioContent({
        data: {
          kind: "Advertisement",
          language,
          tone,
          audience: audience.slice(0, 300),
          brief: [
            `Business: ${business}`,
            `Offer: ${offer}`,
            `Target market: ${market}`,
            `Preferred channels: ${channels.join(", ")}`,
            `Additional verified details: ${details}`,
            "Create a campaign pack with: 3 short ad variations, channel-specific post versions, one clear call to action, suggested hashtags where appropriate, and a simple posting sequence. Adapt wording for the stated market and language. Never invent prices, discounts, guarantees, testimonials, contact details or performance claims. Mark missing facts as placeholders.",
          ].join("\n").slice(0, 3000),
        },
      });
      if (result.ok) setDraft(result.content);
      else setError(result.error === "not_configured"
        ? "AI provider is not configured. Ask the site administrator to configure Gemini or OpenRouter."
        : result.error === "rate_limited"
          ? "AI usage limit reached. Wait one minute and try again."
          : "AI could not complete this draft. Please check your sign-in and try again.");
    } catch {
      setError("Please sign in and try again. Your campaign has not been published.");
    } finally {
      setBusy(false);
    }
  }

  async function copyDraft() {
    try {
      await navigator.clipboard.writeText(draft);
      setCopied(true);
    } catch {
      setError("Copy is unavailable in this browser. Select the draft text and copy it manually.");
    }
  }

  return (
    <>
      <PageHeader
        title="AI Global Campaign Centre"
        subtitle="Prepare advertising campaigns for Rwanda and international audiences from one workspace."
      />
      <main className="mx-auto grid max-w-6xl gap-8 px-4 py-10 lg:grid-cols-[1fr_0.9fr]">
        <section className="space-y-5 rounded-2xl border bg-card p-5 sm:p-7">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-primary/10 p-3 text-primary"><Megaphone className="size-6" /></span>
            <div><h2 className="text-xl font-semibold">Build your campaign</h2><p className="text-sm text-muted-foreground">AI prepares copy; you review it before publishing.</p></div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="campaign-business">Business or brand name</Label><Input id="campaign-business" maxLength={120} value={business} onChange={(e) => setBusiness(e.target.value)} /></div>
            <div className="space-y-2"><Label htmlFor="campaign-market">Target market</Label><Input id="campaign-market" maxLength={160} value={market} onChange={(e) => setMarket(e.target.value)} /></div>
            <div className="space-y-2 sm:col-span-2"><Label htmlFor="campaign-offer">Product, service or announcement</Label><Input id="campaign-offer" maxLength={240} value={offer} onChange={(e) => setOffer(e.target.value)} /></div>
            <div className="space-y-2"><Label htmlFor="campaign-audience">Target audience</Label><Input id="campaign-audience" maxLength={300} value={audience} onChange={(e) => setAudience(e.target.value)} /></div>
            <div className="space-y-2"><Label htmlFor="campaign-language">Campaign language</Label><select id="campaign-language" className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={language} onChange={(e) => setLanguage(e.target.value)}><option>English</option><option>French</option><option>Kinyarwanda</option></select></div>
            <div className="space-y-2 sm:col-span-2"><Label htmlFor="campaign-details">Verified details, location, contact and offer terms</Label><Textarea id="campaign-details" rows={4} maxLength={1600} value={details} onChange={(e) => setDetails(e.target.value)} placeholder="Only include facts you can verify. Do not enter passwords or private customer data." /></div>
          </div>
          <fieldset className="space-y-3"><legend className="font-medium">Channels to prepare</legend><div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{channelOptions.map((channel) => <label key={channel} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={channels.includes(channel)} onChange={() => toggleChannel(channel)} />{channel}</label>)}</div></fieldset>
          <div className="space-y-2"><Label htmlFor="campaign-tone">Campaign tone</Label><select id="campaign-tone" className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={tone} onChange={(e) => setTone(e.target.value)}><option>Friendly and persuasive</option><option>Professional and informative</option><option>Confident and concise</option><option>Warm and community-focused</option></select></div>
          <Button onClick={() => void createCampaignDraft()} disabled={busy} className="w-full"><Sparkles className="mr-2 size-4" />{busy ? "Preparing campaign..." : "Generate campaign with AI"}</Button>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <p className="text-xs text-muted-foreground">AI generation requires a signed-in account and configured server-side provider. Review all facts, translations and legal requirements before use.</p>
        </section>
        <aside className="space-y-5">
          <section className="rounded-2xl border bg-card p-5 sm:p-7">
            <div className="flex items-center gap-2"><Globe2 className="size-5 text-primary" /><h2 className="text-lg font-semibold">Reach audiences worldwide</h2></div>
            <p className="mt-3 text-sm text-muted-foreground">Prepare one campaign for multiple channels, with local wording for Rwanda and other selected markets.</p>
            <div className="mt-4 flex flex-wrap gap-2">{channelOptions.map((channel) => <span key={channel} className="rounded-full border px-3 py-1 text-xs">{channel}</span>)}</div>
          </section>
          <section className="rounded-2xl border bg-card p-5 sm:p-7">
            <div className="flex items-center gap-2"><ShieldCheck className="size-5 text-primary" /><h2 className="text-lg font-semibold">Publishing and robot controls</h2></div>
            <p className="mt-3 text-sm text-muted-foreground">Direct publishing, scheduling and automated replies are not connected yet. They will be enabled only after each platform's official API, account authorization, permissions, rate limits and human approval are configured.</p>
            <p className="mt-3 text-sm font-medium">No mass unsolicited messages, fake engagement or bypassing platform restrictions.</p>
            <p className="mt-3 text-xs text-muted-foreground">Ad budgets and external platform charges are never spent automatically.</p>
          </section>
          {draft && <section className="space-y-3 rounded-2xl border bg-card p-5 sm:p-7"><div className="flex items-center justify-between gap-2"><h2 className="font-semibold">AI campaign draft</h2><Button variant="outline" size="sm" onClick={() => void copyDraft()}><Copy className="mr-2 size-4" />{copied ? "Copied" : "Copy"}</Button></div><Textarea aria-label="AI campaign draft" readOnly rows={16} value={draft} /><p className="text-xs text-muted-foreground">Draft only — nothing has been published or sent.</p></section>}
          <section className="space-y-3 rounded-2xl border border-primary/30 bg-card p-5 sm:p-7">
            <div className="flex items-center gap-2"><ShieldCheck className="size-5 text-primary" /><h2 className="text-lg font-semibold">Admin-approved advertising payments</h2></div>
            <p className="text-sm text-muted-foreground">Every paid campaign must receive a written quote from Admin first. Admin sets the actual service fee and approved advertising budget; AI estimates are not invoices and never trigger a charge.</p>
            <ol className="list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
              <li>Send a campaign brief with your audience, channels, duration and budget range.</li>
              <li>Admin reviews the scope and confirms the exact amount and what it covers.</li>
              <li>Use the official payment page and the payment instructions issued for your approved quote.</li>
              <li>Admin checks the MTN Mobile Money transaction or USDT TRC20 transaction before the campaign is activated.</li>
            </ol>
            <p className="text-sm font-medium">No campaign is activated from a screenshot or an AI calculation alone. Payment must be matched and verified by Admin.</p>
            <div className="flex flex-wrap gap-3">
              <Button asChild><Link to="/brief">Request an advertising quote</Link></Button>
              <Button asChild variant="outline"><Link to="/campaign-payment">Pay campaign invoice</Link></Button>
              <Button asChild variant="outline"><Link to="/pay">Agency plans payment</Link></Button>
            </div>
            <p className="text-xs text-muted-foreground">The current payment portal supports the existing agency payment plans. Campaign-specific invoices and automatic ad-platform budget settlement are not yet connected; Admin must confirm the quote and payment route before accepting campaign funds.</p>
          </section>
          <p className="text-sm text-muted-foreground">Need managed publishing or a paid campaign quote? <Link className="text-primary underline" to="/business-hub">Request advertising support</Link>.</p>
        </aside>
      </main>
    </>
  );
}
