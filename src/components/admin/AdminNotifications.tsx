import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";

type LeadNotice = { id: string; created_at: string; status: string };
type PaymentNotice = { id: string; created_at: string; status: string };
type Notice = { id: string; kind: "lead" | "payment"; createdAt: string; message: string };

type Props = { leads: LeadNotice[]; payments: PaymentNotice[] };

function speakKinyarwanda(message: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(message);
  utterance.lang = "rw-RW";
  utterance.rate = 0.92;
  window.speechSynthesis.speak(utterance);
  return true;
}

export function AdminNotifications({ leads, payments }: Props) {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const seeded = useRef(false);
  const seen = useRef(new Set<string>());

  useEffect(() => {
    if (!seeded.current) {
      leads.forEach((lead) => seen.current.add(`lead:${lead.id}`));
      payments.forEach((payment) => seen.current.add(`payment:${payment.id}`));
      seeded.current = true;
      return;
    }

    const incoming: Notice[] = [];
    for (const lead of leads) {
      const key = `lead:${lead.id}`;
      if (lead.status === "new" && !seen.current.has(key)) {
        seen.current.add(key);
        incoming.push({
          id: key,
          kind: "lead",
          createdAt: lead.created_at,
          message: "Habonetse ubusabe bushya bw'umukiriya. Musuzume ubusabe muri Leads.",
        });
      }
    }
    for (const payment of payments) {
      const key = `payment:${payment.id}`;
      if (payment.status === "submitted" && !seen.current.has(key)) {
        seen.current.add(key);
        incoming.push({
          id: key,
          kind: "payment",
          createdAt: payment.created_at,
          message: "Hari ubwishyu bushya bugomba kugenzurwa. Musuzume muri Payments.",
        });
      }
    }

    if (incoming.length) {
      setNotices((current) => [...incoming, ...current].slice(0, 20));
      if (voiceEnabled) {
        speakKinyarwanda(
          incoming.length === 1
            ? incoming[0]!.message
            : `Hari amatangazo mashya ${incoming.length}. Musuzume muri dashboard.`,
        );
      }
    }
  }, [leads, payments, voiceEnabled]);

  const enableVoice = useCallback(() => {
    const supported =
      typeof window !== "undefined" && "speechSynthesis" in window;
    if (!supported) return;
    setVoiceEnabled(true);
    speakKinyarwanda("Amatangazo y'ijwi arakora. Murakaza neza muri dashboard.");
  }, []);

  const latestMessage =
    notices[0]?.message ??
    "Nta tangazo rishya riraboneka. Ubusabe n'ubwishyu bishya bizagaragara hano.";

  return (
    <section
      aria-label="Admin notifications"
      className="mb-6 rounded-2xl border bg-card p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Bell className="size-5 text-primary" />
          <div>
            <h2 className="font-semibold">Amatangazo y'ubuyobozi</h2>
            <p className="text-sm text-muted-foreground">
              Ubusabe bushya n'ubwishyu butegereje kugenzurwa.
            </p>
          </div>
        </div>
        {voiceEnabled ? (
          <Button type="button" size="sm" variant="outline" onClick={() => {
            setVoiceEnabled(false);
            if (typeof window !== "undefined" && "speechSynthesis" in window) {
              window.speechSynthesis.cancel();
            }
          }}>
            <VolumeX className="mr-2 size-4" /> Zimya ijwi
          </Button>
        ) : (
          <Button type="button" size="sm" variant="outline" onClick={enableVoice}>
            <Volume2 className="mr-2 size-4" /> Fungura amatangazo y'ijwi
          </Button>
        )}
      </div>
      <p aria-live="polite" aria-atomic="true" className="mt-3 rounded-lg bg-muted/60 p-3 text-sm">
        {latestMessage}
      </p>
      {notices.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {notices.map((notice) => (
            <li key={notice.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>{notice.message}</span>
              <span className="text-xs text-muted-foreground">
                {notice.kind === "lead" ? "Leads" : "Payments"} ·{" "}
                {new Date(notice.createdAt).toLocaleString()}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-xs text-muted-foreground">
          Amatangazo y'ijwi akoresha ijwi riboneka kuri telefoni cyangwa mudasobwa yawe.
          Kanda buto yo kuyafungura kugira ngo yemere gukoresha ijwi.
        </p>
      )}
    </section>
  );
}
