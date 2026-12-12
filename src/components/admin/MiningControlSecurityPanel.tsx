import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, LockKeyhole, ShieldCheck, Siren } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  listAdminMiningData,
  reviewMiningContract,
} from "@/lib/crypto-mining.functions";

/**
 * Owner-only platform control panel. The emergency action closes every currently
 * verified mining-contract offer. It does not claim to stop an external provider
 * worker; live worker control remains unavailable until a signed provider adapter
 * is connected and verified.
 */
export function MiningControlSecurityPanel() {
  const queryClient = useQueryClient();
  const load = useServerFn(listAdminMiningData);
  const review = useServerFn(reviewMiningContract);
  const [busy, setBusy] = useState(false);
  const query = useQuery({
    queryKey: ["admin-crypto-mining-control"],
    queryFn: () => load(),
    retry: false,
  });
  const active = (query.data?.contracts ?? []).filter(
    (item) => item.status === "verified" && item.is_active,
  );

  const pauseAllOffers = async () => {
    if (active.length === 0 || busy) return;
    const confirmationMessage = [
      `Pause all ${active.length} verified mining-contract offers?`,
      "This closes the platform marketplace offers but cannot stop an external provider worker.",
    ].join(" ");
    const confirmed = window.confirm(confirmationMessage);
    if (!confirmed) return;

    setBusy(true);
    let paused = 0;
    try {
      // Sequential writes avoid racing row-level review transitions.
      for (const contract of active) {
        await review({
          data: {
            id: contract.id,
            status: "paused",
            verification_notes: [
              "Emergency platform-wide pause by owner admin.",
              "Reverify provider, facility, worker and contract evidence before reactivation.",
            ].join(" "),
          },
        });
        paused += 1;
      }
      toast.success(
        `Emergency pause completed: ${paused} mining offer(s) closed.`,
      );
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["admin-crypto-mining-control"],
        }),
        queryClient.invalidateQueries({ queryKey: ["admin-crypto-mining"] }),
      ]);
    } catch (error) {
      toast.error(
        `Emergency pause partially completed (${paused}/${active.length}). ` +
          `${error instanceof Error ? error.message : "Refresh and retry."}`,
      );
      await queryClient.invalidateQueries({
        queryKey: ["admin-crypto-mining-control"],
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-5 rounded-2xl border border-destructive/30 bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <Siren className="mt-1 size-6 text-destructive" />
          <div>
            <h2 className="text-xl font-bold">
              Mining Control & Security Center
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Central owner-admin controls for marketplace mining offers and
              the current security review.
            </p>
          </div>
        </div>
        <Badge variant="outline">Admin only</Badge>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border p-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="size-4 text-destructive" />
            <h3 className="font-semibold">Emergency mining-offer stop</h3>
          </div>
          {query.isPending ? (
            <p className="mt-2 text-sm text-muted-foreground">
              Checking active offers…
            </p>
          ) : query.isError ? (
            <p className="mt-2 text-sm text-destructive">
              Admin data unavailable. No action can be taken.
            </p>
          ) : (
            <>
              <p className="mt-2 text-sm text-muted-foreground">
                {active.length} verified active contract offer(s) can be closed
                from this control.
              </p>
              <Button
                className="mt-4 w-full"
                variant="destructive"
                disabled={busy || active.length === 0}
                onClick={pauseAllOffers}
              >
                {busy ? "Pausing offers…" : "Pause all mining offers"}
              </Button>
              <p className="mt-2 text-xs text-muted-foreground">
                This closes platform contract offers and blocks new purchases
                through the verified-offer listing. It does not stop a
                third-party worker or external mining pool.
              </p>
            </>
          )}
        </div>

        <div className="rounded-xl border p-4">
          <div className="flex items-center gap-2">
            <LockKeyhole className="size-4" />
            <h3 className="font-semibold">Live worker kill-switch status</h3>
          </div>
          <Badge className="mt-2" variant="outline">
            Not connected
          </Badge>
          <p className="mt-2 text-sm text-muted-foreground">
            No verified provider worker is connected. The platform cannot
            truthfully start or stop external mining yet. A server-side signed
            provider adapter and owner-verified worker pairing are required
            before this control can operate live mining.
          </p>
        </div>
      </div>

      <div className="rounded-xl border p-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="size-4" />
          <h3 className="font-semibold">
            Security review — latest Supabase scan
          </h3>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          The latest scan reported security warnings: 3 public SECURITY DEFINER
          RPCs used by public order/payment flows, 9 authenticated SECURITY
          DEFINER admin RPCs, and leaked-password protection disabled. The
          admin RPCs inspected enforce the admin role internally; public
          endpoints use rate limiting. These findings need periodic review and
          least-privilege grant checks.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button asChild size="sm" variant="outline">
            <a
              href="https://supabase.com/dashboard/project/aqyeyeernsybazldhuaj/advisors"
              target="_blank"
              rel="noreferrer"
            >
              Open Supabase Security Advisor
            </a>
          </Button>
          <Button asChild size="sm" variant="outline">
            <a
              href="https://supabase.com/dashboard/project/aqyeyeernsybazldhuaj/auth/users"
              target="_blank"
              rel="noreferrer"
            >
              Review Auth users & sessions
            </a>
          </Button>
          <Button asChild size="sm" variant="outline">
            <a
              href="https://vercel.com/josephruhangariyo96-6994/rwanda-ai-sales-agency/settings/environment-variables"
              target="_blank"
              rel="noreferrer"
            >
              Review Vercel environment variables
            </a>
          </Button>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          This is a review panel, not a real-time intrusion detector. Never
          expose service-role keys, provider secrets, passwords, wallet seed
          phrases or one-time codes in the browser or support chat.
        </p>
      </div>
    </section>
  );
}
