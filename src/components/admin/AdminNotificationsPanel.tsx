import { useEffect, useMemo, useRef, useState } from "react";
import {
  BriefcaseBusiness,
  CreditCard,
  MessageSquareText,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type Lead = Tables<"leads">;
type Payment = Tables<"payment_requests">;
type EmployerRegistration = {
  id: string;
  employer_name: string;
  company_name: string | null;
  job_title: string | null;
  registration_status: string;
  created_at: string;
  job_submitted_at: string | null;
};

type Notice = {
  id: string;
  title: string;
  detail: string;
  createdAt: string;
  kind: "lead" | "payment" | "follow-up" | "employer-registration";
};

function isFollowUpDue(lead: Lead, now: number) {
  if (lead.status !== "new" && lead.status !== "contacted") return false;
  const anchor =
    lead.status === "contacted"
      ? (lead.updated_at ?? lead.created_at)
      : lead.created_at;
  const age = now - new Date(anchor).getTime();
  return Number.isFinite(age) && age >= 24 * 60 * 60 * 1000;
}

export function AdminNotificationsPanel({
  leads,
  payments,
  employerRegistrations,
}: {
  leads: Lead[];
  payments: Payment[];
  employerRegistrations: EmployerRegistration[];
}) {
  const [soundEnabled, setSoundEnabled] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const previousNoticeIdsRef = useRef<Set<string> | null>(null);
  const now = Date.now();
  const minuteBucket = Math.floor(now / 60_000);
  const notices = useMemo<Notice[]>(
    () =>
      [
        ...leads
          .filter((lead) => lead.status === "new")
          .map((lead) => ({
            id: `lead:${lead.id}`,
            title: "New customer enquiry",
            detail: `${lead.name} · ${lead.service || "General enquiry"}`,
            createdAt: lead.created_at,
            kind: "lead" as const,
          })),
        ...leads
          .filter((lead) => isFollowUpDue(lead, now))
          .map((lead) => ({
            id: `follow-up:${lead.id}`,
            title: "Customer follow-up overdue",
            detail: `${lead.name} · received more than 24 hours ago`,
            createdAt: lead.updated_at ?? lead.created_at,
            kind: "follow-up" as const,
          })),
        ...payments
          .filter((payment) => payment.status === "submitted")
          .map((payment) => ({
            id: `payment:${payment.id}`,
            title: "Payment awaiting verification",
            detail: `${payment.name} · ${payment.reference} · ${Number(
              payment.amount_usd,
            ).toFixed(2)}`,
            createdAt: payment.created_at,
            kind: "payment" as const,
          })),
        ...employerRegistrations
          .filter(
            (registration) => registration.registration_status === "submitted",
          )
          .map((registration) => ({
            id: `employer-registration:${registration.id}`,
            title: "Jobs & Careers registration submitted",
            detail: [
              registration.company_name || registration.employer_name,
              registration.job_title || "Job details submitted",
            ].join(" · "),
            createdAt: registration.job_submitted_at ?? registration.created_at,
            kind: "employer-registration" as const,
          })),
      ].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      ),
    [leads, payments, employerRegistrations, minuteBucket],
  );

  useEffect(() => {
    const currentIds = new Set(notices.map((notice) => notice.id));
    const previousIds = previousNoticeIdsRef.current;

    // Establish the initial snapshot silently; later arrivals produce a tone.
    if (previousIds && soundEnabled) {
      const hasNewNotice = [...currentIds].some((id) => !previousIds.has(id));
      const audioContext = audioContextRef.current;
      if (hasNewNotice && audioContext?.state === "running") {
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        const startAt = audioContext.currentTime;
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(880, startAt);
        oscillator.frequency.setValueAtTime(1174.66, startAt + 0.11);
        gain.gain.setValueAtTime(0.0001, startAt);
        gain.gain.exponentialRampToValueAtTime(0.12, startAt + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.32);
        oscillator.connect(gain);
        gain.connect(audioContext.destination);
        oscillator.start(startAt);
        oscillator.stop(startAt + 0.33);
      }
    }

    previousNoticeIdsRef.current = currentIds;
  }, [notices, soundEnabled]);

  useEffect(
    () => () => {
      void audioContextRef.current?.close();
      audioContextRef.current = null;
    },
    [],
  );

  const toggleSound = async () => {
    if (soundEnabled) {
      setSoundEnabled(false);
      return;
    }

    const AudioContextConstructor = window.AudioContext;
    if (!AudioContextConstructor) return;

    try {
      const audioContext =
        audioContextRef.current ?? new AudioContextConstructor();
      audioContextRef.current = audioContext;
      await audioContext.resume();
      setSoundEnabled(audioContext.state === "running");
    } catch {
      setSoundEnabled(false);
    }
  };

  const visible = notices.slice(0, 8);
  return (
    <section
      aria-labelledby="admin-notifications-title"
      className="mb-8 rounded-2xl border bg-card p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div>
            <h2
              id="admin-notifications-title"
              className="text-lg font-semibold"
            >
              Admin notifications
            </h2>
            <p className="text-sm text-muted-foreground">
              New enquiries, overdue follow-ups and payments requiring review.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={soundEnabled}
            onClick={() => void toggleSound()}
            className="inline-flex min-h-10 items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {soundEnabled ? (
              <Volume2 className="size-4" aria-hidden="true" />
            ) : (
              <VolumeX className="size-4" aria-hidden="true" />
            )}
            {soundEnabled ? "Sound on" : "Enable sound"}
          </button>
          <span
            className="rounded-full bg-muted px-3 py-1 text-sm font-semibold tabular-nums"
          >
            {notices.length} needs attention
          </span>
        </div>
      </div>
      {visible.length === 0 ? (
        <p className="mt-4 rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">
          No new admin notifications. This list refreshes automatically while the
          admin dashboard is open.
        </p>
      ) : (
        <ul className="mt-4 grid gap-2 md:grid-cols-2">
          {visible.map((notice) => {
            const Icon =
              notice.kind === "payment"
                ? CreditCard
                : notice.kind === "employer-registration"
                  ? BriefcaseBusiness
                  : MessageSquareText;
            return (
              <li
                key={notice.id}
                className="flex min-w-0 items-start gap-3 rounded-xl border p-3"
              >
                <Icon
                  className="mt-0.5 size-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{notice.title}</p>
                  <p className="mt-1 break-words text-sm text-muted-foreground">
                    {notice.detail}
                  </p>
                  <time
                    className="mt-2 block text-xs text-muted-foreground"
                    dateTime={notice.createdAt}
                  >
                    {new Intl.DateTimeFormat("en", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    }).format(new Date(notice.createdAt))}
                  </time>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {notices.length > visible.length && (
        <p className="mt-3 text-xs text-muted-foreground">
          Showing the latest {visible.length} of {notices.length} notifications.
        </p>
      )}
      <p className="mt-3 text-xs text-muted-foreground">
        In-dashboard alerts only. Keep this dashboard open and enable sound after
        interacting with the page; browser push, SMS and email delivery are not
        enabled yet.
      </p>
    </section>
  );
}
