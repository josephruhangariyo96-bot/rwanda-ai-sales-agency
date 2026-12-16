import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { listMemberModuleAccess, setMemberModuleAccess } from "@/lib/admin.functions";

const modules = [
  { key: "ai_market", label: "AI Market" },
  { key: "business_hub", label: "AI Africa Business Hub" },
  { key: "ai_world_studio", label: "AI World Studio" },
  { key: "jobs_careers", label: "Jobs & Careers" },
  { key: "automation_studio", label: "Automation Studio" },
  { key: "crypto_harvest_hub", label: "Crypto Harvest Hub" },
  { key: "agency_services", label: "Agency Services" },
  { key: "subscriptions", label: "Subscriptions" },
] as const;

export function AdminMemberModuleAccess() {
  const queryClient = useQueryClient();
  const fetchAccess = useServerFn(listMemberModuleAccess);
  const saveAccess = useServerFn(setMemberModuleAccess);
  const [busy, setBusy] = useState<string | null>(null);
  const query = useQuery({
    queryKey: ["admin-member-module-access"],
    queryFn: () => fetchAccess(),
    refetchInterval: 60_000,
  });
  const assignments = query.data?.assignments ?? [];
  const enabled = (userId: string, moduleKey: string) =>
    assignments.some(
      (item) => item.user_id === userId && item.module_key === moduleKey && item.active,
    );

  const toggle = async (
    userId: string,
    moduleKey: (typeof modules)[number]["key"],
    active: boolean,
  ) => {
    const key = userId + ":" + moduleKey;
    setBusy(key);
    try {
      await saveAccess({ data: { userId, moduleKey, active } });
      toast.success(active ? "Module access granted." : "Module access revoked.");
      await queryClient.invalidateQueries({ queryKey: ["admin-member-module-access"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update module access.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="mb-8 space-y-4 rounded-xl border bg-card p-4 sm:p-6">
      <header>
        <h2 className="text-xl font-semibold">Member module access</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Grant or revoke each module separately. Changes are checked again by protected server
          actions. New members appear after their account profile is created.
        </p>
      </header>
      {query.isPending ? (
        <p className="text-sm text-muted-foreground">Loading member accounts…</p>
      ) : query.isError ? (
        <p role="alert" className="text-sm text-destructive">
          Member access could not be loaded. Confirm admin sign-in and Supabase policies.
        </p>
      ) : !query.data?.profiles.length ? (
        <p className="text-sm text-muted-foreground">
          No member profiles yet. Ask members to register through the website first.
        </p>
      ) : (
        <div className="space-y-3">
          {query.data.profiles.map((profile) => {
            const displayName =
              profile.full_name || profile.handle || profile.phone || "Member account";
            return (
              <article key={profile.id} className="space-y-3 rounded-lg border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-medium">{displayName}</h3>
                    <p className="break-all text-xs text-muted-foreground">
                      {profile.phone || profile.id}
                    </p>
                  </div>
                  <Badge variant="outline">{profile.country || "Account"}</Badge>
                </div>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {modules.map((module) => {
                    const active = enabled(profile.id, module.key);
                    const key = profile.id + ":" + module.key;
                    return (
                      <div
                        key={module.key}
                        className="flex items-center justify-between gap-2 rounded-md bg-muted/40 px-3 py-2"
                      >
                        <span className="text-sm">{module.label}</span>
                        <Button
                          type="button"
                          size="sm"
                          variant={active ? "default" : "outline"}
                          disabled={busy === key}
                          aria-pressed={active}
                          onClick={() => void toggle(profile.id, module.key, !active)}
                        >
                          {busy === key ? "Saving…" : active ? "Allowed" : "Grant"}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
