import { useCallback, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  AlertCircle,
  CheckCircle2,
  LoaderCircle,
  RefreshCw,
  Wifi,
  WifiOff,
} from "lucide-react";
import { PageHeader } from "@/components/site/PageHeader";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { pageHead } from "@/lib/seo";

type CheckState = "checking" | "ok" | "failed" | "unknown";

type Diagnostics = {
  network: CheckState;
  https: CheckState;
  app: CheckState;
  checkedAt: string | null;
};

const initialDiagnostics: Diagnostics = {
  network: "checking",
  https: "checking",
  app: "checking",
  checkedAt: null,
};

const statusIcons = {
  ok: CheckCircle2,
  failed: AlertCircle,
  checking: LoaderCircle,
  unknown: AlertCircle,
};

function StatusRow({
  label,
  status,
  detail,
}: {
  label: string;
  status: CheckState;
  detail: string;
}) {
  const Icon = statusIcons[status];
  const iconClassName = [
    "mt-0.5 size-5 shrink-0",
    status === "ok"
      ? "text-emerald-600"
      : status === "failed"
        ? "text-destructive"
        : "text-muted-foreground",
    status === "checking" ? "animate-spin" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="flex items-start gap-3 border-b border-border py-4 last:border-0">
      <Icon aria-hidden="true" className={iconClassName} />
      <div className="min-w-0">
        <p className="font-medium">{label}</p>
        <p className="text-sm text-muted-foreground">{detail}</p>
      </div>
      <span className="ml-auto text-xs font-semibold uppercase text-muted-foreground">
        {status}
      </span>
    </div>
  );
}

function DiagnosticsPage() {
  const [results, setResults] = useState<Diagnostics>(initialDiagnostics);

  const runChecks = useCallback(async () => {
    setResults({
      network: navigator.onLine ? "ok" : "failed",
      https: window.location.protocol === "https:" ? "ok" : "failed",
      app: "checking",
      checkedAt: null,
    });

    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8000);

    try {
      const response = await fetch(
        `/favicon.ico?network-check=${Date.now()}`,
        {
          method: "HEAD",
          cache: "no-store",
          credentials: "omit",
          signal: controller.signal,
        },
      );

      setResults((current) => ({
        ...current,
        app: response.ok ? "ok" : "failed",
        checkedAt: new Date().toISOString(),
      }));
    } catch {
      setResults((current) => ({
        ...current,
        app: "failed",
        checkedAt: new Date().toISOString(),
      }));
    } finally {
      window.clearTimeout(timeout);
    }
  }, []);

  useEffect(() => {
    void runChecks();

    const updateNetwork = () => {
      setResults((current) => ({
        ...current,
        network: navigator.onLine ? "ok" : "failed",
      }));
    };

    window.addEventListener("online", updateNetwork);
    window.addEventListener("offline", updateNetwork);

    return () => {
      window.removeEventListener("online", updateNetwork);
      window.removeEventListener("offline", updateNetwork);
    };
  }, [runChecks]);

  const protocol =
    typeof window === "undefined" ? "unknown" : window.location.protocol;
  const checkedAt = results.checkedAt
    ? `Last checked: ${new Date(results.checkedAt).toLocaleString()}`
    : "Checking…";

  return (
    <>
      <PageHeader
        title="Network & website diagnostics"
        subtitle="Check this device's connection to the Rwanda AI Sales Agency website."
      />
      <main className="mx-auto max-w-3xl space-y-6 px-4 py-10">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {results.network === "ok" ? (
                <Wifi className="size-5" />
              ) : (
                <WifiOff className="size-5" />
              )}
              Connection checks
            </CardTitle>
            <CardDescription>
              These checks run in your browser and do not collect passwords,
              tokens, or personal data.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <StatusRow
              label="Device network"
              status={results.network}
              detail="Browser online/offline signal; internet access is not guaranteed."
            />
            <StatusRow
              label="Secure HTTPS"
              status={results.https}
              detail={`Current page protocol: ${protocol}`}
            />
            <StatusRow
              label="Website response"
              status={results.app}
              detail="A lightweight request to this website's public favicon endpoint."
            />
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <Button
                onClick={() => void runChecks()}
                variant="outline"
                className="gap-2"
              >
                <RefreshCw className="size-4" />
                Run checks again
              </Button>
              <p className="text-xs text-muted-foreground">{checkedAt}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>When the site does not open on mobile data</CardTitle>
            <CardDescription>
              A DNS failure happens before this page can load, so this page
              cannot test or repair a carrier's DNS resolver.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>
              1. Try the same address on Wi-Fi and mobile data, then compare
              the result.
            </p>
            <p>
              2. If available, try another trusted network or DNS resolver on
              your device.
            </p>
            <p>
              3. Record the network name, approximate time, and exact browser
              error. Do not share passwords or authentication codes.
            </p>
            <p>
              4. If this diagnostics page opens but a feature fails, report the
              page name and the error shown; that is an application/API issue
              rather than a pre-load DNS failure.
            </p>
            <p className="rounded-lg bg-muted p-3 text-foreground">
              This page does not change DNS settings, contact the mobile
              carrier, or claim that the website is reachable from every
              network.
            </p>
          </CardContent>
        </Card>
      </main>
    </>
  );
}

export const Route = createFileRoute("/diagnostics")({
  head: () =>
    pageHead(
      "Network diagnostics",
      "Check your device connection and website response; troubleshoot mobile DNS errors.",
      { path: "/diagnostics", noindex: true },
    ),
  component: DiagnosticsPage,
});
