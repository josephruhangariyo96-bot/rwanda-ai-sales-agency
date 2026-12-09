import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Info, Megaphone, X } from "lucide-react";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";

type Announcement = {
  id: string;
  title: string;
  body: string;
  severity: "info" | "success" | "warning";
  starts_at: string | null;
  ends_at: string | null;
};

export function AnnouncementBanner() {
  const [dismissed, setDismissed] = useState<string[]>([]);
  const announcements = useQuery({
    queryKey: ["public-site-announcements"],
    queryFn: async (): Promise<Announcement[]> => {
      const db = supabase as any;
      const { data, error } = await db
        .from("site_announcements")
        .select("id,title,body,severity,starts_at,ends_at")
        .eq("status", "published")
        .order("created_at", { ascending: false })
        .limit(5);
      if (error) throw error;
      const now = Date.now();
      return (data ?? []).filter(
        (item: Announcement) =>
          (!item.starts_at || new Date(item.starts_at).getTime() <= now) &&
          (!item.ends_at || new Date(item.ends_at).getTime() > now),
      );
    },
    staleTime: 60_000,
    refetchInterval: 60_000,
    retry: 1,
  });

  const visible = (announcements.data ?? []).filter((item) => !dismissed.includes(item.id));
  if (!visible.length) return null;

  return (
    <section
      aria-label="Website announcements"
      className="mx-auto w-full max-w-7xl space-y-2 px-4 pt-3"
    >
      {visible.map((item) => {
        const Icon =
          item.severity === "warning"
            ? AlertTriangle
            : item.severity === "success"
              ? Megaphone
              : Info;
        const tone =
          item.severity === "warning"
            ? "border-amber-500/40 bg-amber-500/10"
            : item.severity === "success"
              ? "border-emerald-500/40 bg-emerald-500/10"
              : "border-primary/30 bg-primary/5";
        return (
          <div key={item.id} className={`flex items-start gap-3 rounded-xl border p-4 ${tone}`}>
            <Icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold">{item.title}</h2>
              <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{item.body}</p>
            </div>
            <button
              type="button"
              className="rounded-md p-1 text-muted-foreground hover:bg-background/70"
              aria-label="Dismiss announcement"
              onClick={() => setDismissed((current) => [...current, item.id])}
            >
              <X className="size-4" />
            </button>
          </div>
        );
      })}
    </section>
  );
}
