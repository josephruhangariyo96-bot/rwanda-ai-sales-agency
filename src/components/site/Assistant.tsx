import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { MessageCircleQuestion, Send, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { answerQuestion } from "@/lib/assistant";
import { useI18n } from "@/lib/i18n";
import { whatsappLink } from "@/lib/contact";
import { publicConfigQuery, pricesFrom } from "@/lib/queries";
import { WhatsAppIcon } from "./WhatsAppIcon";

type Msg = { from: "bot" | "user"; text: string; handoff?: boolean };

export function Assistant() {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [q, setQ] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const { data } = useQuery({ ...publicConfigQuery, enabled: open });
  const prices = pricesFrom(data);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [msgs]);

  const ask = (text: string) => {
    const clean = text.trim().slice(0, 300);
    if (!clean) return;
    const a = answerQuestion(clean, lang, prices);
    setMsgs((m) => [
      ...m,
      { from: "user", text: clean },
      a
        ? { from: "bot", text: a.text }
        : { from: "bot", text: t.assistant.fallback, handoff: true },
    ]);
    setQ("");
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-4 right-4 z-30 flex items-center gap-2 rounded-full bg-gradient-brand px-4 py-3 text-sm font-semibold text-primary-foreground shadow-glow"
        aria-label={t.assistant.open}
      >
        <MessageCircleQuestion className="size-5" />{" "}
        <span className="hidden sm:inline">{t.assistant.title}</span>
      </button>
    );
  }
  return (
    <div
      role="dialog"
      aria-label={t.assistant.title}
      className="fixed inset-x-2 bottom-2 z-30 flex max-h-[80vh] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-glow sm:inset-x-auto sm:right-4 sm:bottom-4 sm:w-96"
    >
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <p className="font-semibold">{t.assistant.title}</p>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t.assistant.close}
          onClick={() => setOpen(false)}
        >
          <X />
        </Button>
      </div>
      <p className="bg-muted px-4 py-2 text-xs text-muted-foreground">
        {t.assistant.disclaimer}
      </p>
      <div
        className="flex-1 space-y-3 overflow-y-auto p-4 text-sm"
        aria-live="polite"
      >
        <p className="rounded-xl bg-secondary p-3">{t.assistant.greet}</p>
        {msgs.map((m, i) => (
          <div
            key={i}
            className={
              m.from === "user"
                ? "ml-8 rounded-xl bg-primary p-3 text-primary-foreground"
                : "mr-8 rounded-xl bg-secondary p-3"
            }
          >
            {m.text}
            {m.handoff && (
              <div className="mt-2 flex flex-wrap gap-2">
                <a
                  href={whatsappLink(msgs[i - 1]?.text)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-md bg-whatsapp px-2 py-1 text-xs font-medium text-whatsapp-foreground"
                >
                  <WhatsAppIcon className="size-3" /> WhatsApp
                </a>
                <Link
                  to="/contact"
                  onClick={() => setOpen(false)}
                  className="rounded-md border border-border px-2 py-1 text-xs"
                >
                  {t.cta.enquire}
                </Link>
              </div>
            )}
          </div>
        ))}
        {msgs.length === 0 && (
          <div className="flex flex-wrap gap-2">
            {t.assistant.suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => ask(s)}
                className="rounded-full border border-border px-3 py-1 text-xs hover:border-primary"
              >
                {s}
              </button>
            ))}
          </div>
        )}
        <div ref={endRef} />
      </div>
      <form
        className="flex gap-2 border-t border-border p-3"
        onSubmit={(e) => {
          e.preventDefault();
          ask(q);
        }}
      >
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t.assistant.placeholder}
          maxLength={300}
          aria-label={t.assistant.placeholder}
        />
        <Button type="submit" size="icon" aria-label={t.assistant.send}>
          <Send />
        </Button>
      </form>
    </div>
  );
}
