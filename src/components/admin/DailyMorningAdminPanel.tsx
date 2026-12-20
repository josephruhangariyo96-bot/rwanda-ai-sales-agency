import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { LoaderCircle, Sparkles } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { generateAdminAi } from "@/lib/admin-ai.functions";

type Edition = {
  id: string;
  edition_date: string;
  language: "rw" | "en" | "fr";
  title: string;
  summary: string | null;
  content: Array<{ type: "text"; body: string }>;
  status: "draft" | "published";
  published_at: string | null;
  created_at: string;
};

function getKigaliDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Kigali",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values["year"]}-${values["month"]}-${values["day"]}`;
}

export function DailyMorningAdminPanel() {
  const client = useQueryClient();
  const [date, setDate] = useState(getKigaliDate);
  const [language, setLanguage] = useState<"rw" | "en" | "fr">("rw");
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);
  const [aiBrief, setAiBrief] = useState("");
  const [generating, setGenerating] = useState(false);
  const runAi = useServerFn(generateAdminAi);
  // The table is protected by RLS: only users with the Admin role can insert or update.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabase as any;
  const editions = useQuery({
    queryKey: ["admin-daily-morning-editions"],
    queryFn: async () => {
      const { data, error } = await db
        .from("daily_morning_editions")
        .select(
          "id, edition_date, language, title, summary, content, status, published_at, created_at",
        )
        .order("edition_date", { ascending: false })
        .order("language");
      if (error) throw error;
      return (data ?? []) as Edition[];
    },
  });

  const reset = () => {
    setTitle("");
    setSummary("");
    setBody("");
    setAiBrief("");
  };

  const generateDraft = async () => {
    if (title.trim().length < 3 || aiBrief.trim().length < 10) {
      toast.error("Add an edition title and verified source notes before generating.");
      return;
    }
    setGenerating(true);
    try {
      const response = await runAi({
        data: {
          activity: "daily_morning",
          language: language === "rw" ? "Kinyarwanda" : language === "fr" ? "French" : "English",
          tone: "accurate, neutral, concise newsroom editor",
          brief: [
            `Edition date: ${date}`,
            `Edition title: ${title.trim()}`,
            `Summary or angle: ${summary.trim() || "Not supplied"}`,
            "Verified source notes supplied by the admin:",
            aiBrief.trim(),
            "Write an editable draft only. Do not invent events, names, quotes, numbers, dates, or sources. If the notes do not support a factual article, return a structured outline with clear [VERIFY] placeholders.",
          ].join("\n"),
        },
      });
      if (!response.ok) {
        const message =
          response.error === "not_configured"
            ? "AI provider is not configured on the server."
            : response.error === "rate_limited"
              ? "Please wait one minute before generating again."
              : response.error === "credits"
                ? "The AI provider has no available credits."
                : "AI draft generation could not be completed.";
        throw new Error(message);
      }
      setBody(response.content);
      toast.success("AI draft generated. Review every fact before saving or publishing.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "AI draft generation failed.");
    } finally {
      setGenerating(false);
    }
  };

  const save = async (status: "draft" | "published") => {
    if (!date || !title.trim() || !body.trim()) {
      toast.error("Add an edition date, title and content first.");
      return;
    }
    setSaving(true);
    try {
      const { data: auth } = await supabase.auth.getUser();
      const payload = {
        edition_date: date,
        language,
        title: title.trim(),
        summary: summary.trim() || null,
        content: [{ type: "text" as const, body: body.trim() }],
        status,
        created_by: auth.user?.id ?? null,
        published_at: status === "published" ? new Date().toISOString() : null,
      };
      const { error } = await db
        .from("daily_morning_editions")
        .upsert(payload, { onConflict: "edition_date,language" });
      if (error) throw error;
      toast.success(status === "published" ? "Edition published." : "Draft saved.");
      await client.invalidateQueries({
        queryKey: ["admin-daily-morning-editions"],
      });
      await client.invalidateQueries({
        queryKey: ["daily-morning-published-editions"],
      });
      reset();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Edition could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (edition: Edition, status: "draft" | "published") => {
    setSaving(true);
    try {
      const { error } = await db
        .from("daily_morning_editions")
        .update({
          status,
          published_at: status === "published" ? new Date().toISOString() : null,
        })
        .eq("id", edition.id);
      if (error) throw error;
      toast.success(status === "published" ? "Edition published." : "Edition moved to draft.");
      await client.invalidateQueries({
        queryKey: ["admin-daily-morning-editions"],
      });
      await client.invalidateQueries({
        queryKey: ["daily-morning-published-editions"],
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Edition status could not be changed.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">Rwanda Daily Morning editions</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Write, save and publish the daily edition in Kinyarwanda, English or French. Only Admin
          can manage editions.
        </p>
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const submitter = (event.nativeEvent as SubmitEvent)
            .submitter as HTMLButtonElement | null;
          void save(submitter?.value === "published" ? "published" : "draft");
        }}
        className="grid gap-4 rounded-2xl border bg-card p-5"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-sm">
            <span className="font-medium">Edition date</span>
            <Input
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              required
            />
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-medium">Language</span>
            <select
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={language}
              onChange={(event) => setLanguage(event.target.value as "rw" | "en" | "fr")}
            >
              <option value="rw">Kinyarwanda</option>
              <option value="en">English</option>
              <option value="fr">Français</option>
            </select>
          </label>
        </div>
        <label className="space-y-1 text-sm">
          <span className="font-medium">Edition title</span>
          <Input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={180}
            required
            placeholder="Amakuru y'ingenzi yo muri iki gitondo"
          />
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-medium">AI generation brief / verified source notes</span>
          <Textarea
            value={aiBrief}
            onChange={(event) => setAiBrief(event.target.value)}
            rows={3}
            maxLength={4000}
            placeholder="Paste verified source notes or a topic outline. Do not include private customer data."
          />
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={generating || title.trim().length < 3 || aiBrief.trim().length < 10}
            onClick={() => void generateDraft()}
          >
            {generating ? (
              <LoaderCircle className="mr-2 size-4 animate-spin" />
            ) : (
              <Sparkles className="mr-2 size-4" />
            )}
            {generating ? "Generating draft…" : "Generate edition with AI"}
          </Button>
          <p className="text-xs text-muted-foreground">
            AI creates an editable draft only. It never saves or publishes automatically.
          </p>
        </div>
        <label className="space-y-1 text-sm">
          <span className="font-medium">Short summary</span>
          <Textarea
            value={summary}
            onChange={(event) => setSummary(event.target.value)}
            maxLength={1000}
            rows={2}
            placeholder="Incamake y'ingenzi..."
          />
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-medium">Edition content</span>
          <Textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            maxLength={30000}
            rows={10}
            required
            placeholder="Andika amakuru, ibyiciro, n'amasoko yabyo..."
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" name="intent" value="draft" variant="outline" disabled={saving}>
            {saving ? "Saving…" : "Save draft"}
          </Button>
          <Button type="submit" name="intent" value="published" disabled={saving}>
            Publish edition
          </Button>
        </div>
      </form>
      <div className="space-y-3">
        <h3 className="font-semibold">Saved editions</h3>
        {editions.isPending ? (
          <p className="text-sm text-muted-foreground">Loading editions…</p>
        ) : null}
        {editions.isError ? (
          <p role="alert" className="text-sm text-destructive">
            Could not load editions. Check Admin access and database policies.
          </p>
        ) : null}
        {(editions.data ?? []).map((edition) => (
          <article key={edition.id} className="rounded-xl border bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-semibold">{edition.title}</p>
                <p className="text-xs text-muted-foreground">
                  {edition.edition_date} · {edition.language.toUpperCase()}
                </p>
              </div>
              <span className="rounded-full border px-2.5 py-1 text-xs">{edition.status}</span>
            </div>
            {edition.summary ? (
              <p className="mt-2 text-sm text-muted-foreground">{edition.summary}</p>
            ) : null}
            <div className="mt-3 flex gap-2">
              {edition.status === "draft" ? (
                <Button
                  size="sm"
                  disabled={saving}
                  onClick={() => void changeStatus(edition, "published")}
                >
                  Publish
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={saving}
                  onClick={() => void changeStatus(edition, "draft")}
                >
                  Move to draft
                </Button>
              )}
            </div>
          </article>
        ))}
        {!editions.isPending && !editions.isError && !(editions.data ?? []).length ? (
          <p className="rounded-xl border p-6 text-center text-sm text-muted-foreground">
            No editions saved yet.
          </p>
        ) : null}
      </div>
    </section>
  );
}
