import { Bell, CreditCard, MessageSquareText } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type Lead = Tables<"leads">;
type Payment = Tables<"payment_requests">;

type Notice = {
  id: string;
  title: string;
  detail: string;
  createdAt: string;
  kind: "lead" | "payment" | "follow-up";
};

function isFollowUpDue(lead: Lead, now: number) {
  if (lead.status !== "new" && lead.status !== "contacted") return false;
  const anchor =
    lead.status === "contacted" ? (lead.updated_at ?? lead.created_at) : lead.created_at;
  const age = now - new Date(anchor).getTime();
  return Number.isFinite(age) && age >= 24 * 60 * 60 * 1000;
}

export function AdminNotificationsPanel({
  leads,
  payments,
}: {
  leads: Lead[];
  payments: Payment[];
}) {
  const now = Date.now();
  const notices: Notice[] = [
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
        detail: `${payment.name} · ${payment.reference} · $${Number(payment.amount_usd).toFixed(2)}`,
        createdAt: payment.created_at,
        kind: "payment" as const,
      })),
  ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const visible = notices.slice(0, 8);
  return (
    <section
      aria-labelledby="admin-notifications-title"
      className="mb-8 rounded-2xl border bg-card p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-primary/10 p-2 text-primary">
            <Bell className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 id="admin-notifications-title" className="text-lg font-semibold">
              Admin notifications
            </h2>
            <p className="text-sm text-muted-foreground">
              New enquiries, overdue follow-ups and payments requiring review.
            </p>
          </div>
        </div>
        <span className="rounded-full bg-muted px-3 py-1 text-sm font-semibold tabular-nums">
          {notices.length} needs attention
        </span>
      </div>
      {visible.length === 0 ? (
        <p className="mt-4 rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">
          No new admin notifications. This list refreshes automatically while the admin dashboard is
          open.
        </p>
      ) : (
        <ul className="mt-4 grid gap-2 md:grid-cols-2">
          {visible.map((notice) => {
            const Icon = notice.kind === "payment" ? CreditCard : MessageSquareText;
            return (
              <li
                key={notice.id}
                className="flex min-w-0 items-start gap-3 rounded-xl border p-3"
              >
                <Icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{notice.title}</p>
                  <p className="mt-1 break-words text-sm text-muted-foreground">{notice.detail}</p>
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
        In-dashboard alerts only; push, SMS and email notifications are not enabled yet.
      </p>
    </section>
  );
}
