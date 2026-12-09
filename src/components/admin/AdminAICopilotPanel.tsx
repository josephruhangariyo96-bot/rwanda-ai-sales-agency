import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Sparkles, Workflow, Copy, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { generateAdminAi } from "@/lib/admin-ai.functions";

const activities = [
  { value: "admin_assistant", label: "Admin operations assistant" },
  { value: "automation_plan", label: "AI automation workflow" },
  { value: "marketing_content", label: "Marketing and sales content" },
  { value: "customer_reply", label: "Customer response draft" },
  { value: "operations_report", label: "Operations report" },
  { value: "studio_script", label: "Video and voice script" },
] as const;

export function AdminAICopilotPanel() {
  const runAi = useServerFn(generateAdminAi);
  const [activity, setActivity] = useState<(typeof activities)[number]["value"]>("admin_assistant");
  const [language, setLanguage] = useState<"English" | "French" | "Kinyarwanda">("English");
  const [brief, setBrief] = useState("");
  const [result, setResult] = useState("");
  const [provider, setProvider] = useState("");
  const [busy, setBusy] = useState(false);

  const generate = async () => {
    if (brief.trim().length < 5) {
      toast.error("Write a short request first.");
      return;
    }
    setBusy(true);
    setResult("");
    try {
      const response = await runAi({
        data: {
          activity,
          brief: brief.trim(),
          language,
          tone: "clear, practical and professional",
        },
      });
      if (!response.ok) {
        const messages: Record<string, string> = {
          not_configured: "AI provider is not configured on the server.",
          rate_limited: "Please wait a minute before generating again.",
          credits: "The AI provider has no available credits.",
          provider_busy: "The AI provider is busy. Try again shortly.",
          provider_timeout: "The AI provider timed out. Try again.",
          gemini_access_denied: "Gemini key or access was rejected.",
          openrouter_access_denied: "OpenRouter key or access was rejected.",
        };
        throw new Error(messages[response.error] ?? "AI generation could not be completed.");
      }
      setResult(response.content);
      setProvider(response.provider);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "AI generation failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-5 rounded-2xl border bg-card p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="rounded-xl bg-primary/10 p-3 text-primary">
          <Sparkles className="size-6" />
        </span>
        <div>
          <h2 className="text-xl font-semibold">Private AI Admin Copilot</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Generate plans, content, customer drafts and operational guidance for every platform
            activity.
          </p>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1.5 text-sm font-medium">
          Activity
          <select
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            value={activity}
            onChange={(event) => setActivity(event.target.value as typeof activity)}
          >
            {activities.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1.5 text-sm font-medium">
          Output language
          <select
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            value={language}
            onChange={(event) => setLanguage(event.target.value as typeof language)}
          >
            <option>English</option>
            <option>French</option>
            <option>Kinyarwanda</option>
          </select>
        </label>
      </div>
      <label className="block space-y-2 text-sm font-medium">
        What should AI help you do?
        <Textarea
          value={brief}
          onChange={(event) => setBrief(event.target.value)}
          rows={5}
          maxLength={4000}
          placeholder="Example: Create a safe follow-up workflow for new AI Market seller enquiries. Include approval steps and failure handling."
        />
      </label>
      <Button onClick={() => void generate()} disabled={busy || brief.trim().length < 5}>
        {busy ? (
          <LoaderCircle className="mr-2 size-4 animate-spin" />
        ) : activity === "automation_plan" ? (
          <Workflow className="mr-2 size-4" />
        ) : (
          <Sparkles className="mr-2 size-4" />
        )}
        {busy ? "Generating…" : "Generate with AI"}
      </Button>
      {result && (
        <div className="space-y-3 rounded-xl border bg-background p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold">
              AI result <span className="font-normal text-muted-foreground">· {provider}</span>
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                void navigator.clipboard.writeText(result);
                toast.success("Copied.");
              }}
            >
              <Copy className="mr-2 size-4" /> Copy
            </Button>
          </div>
          <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-6">
            {result}
          </pre>
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        AI suggestions are drafts only. Do not paste passwords, API keys, wallet secrets or
        unnecessary customer personal data. Payments, membership approvals, publishing and
        account-permission changes remain admin-controlled.
      </p>
    </section>
  );
}
