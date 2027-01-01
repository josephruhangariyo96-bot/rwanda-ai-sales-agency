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

type CheckState = "checking" | "ok" | "failed";

type Diagnostics = {
  network: CheckState;
  https: CheckState;
  app: CheckState;
  checkedAt: string | null;
};

const initialResults: Diagnostics = {
  network: "checking",
  https: "checking",
  app: "checking",
  checkedAt: null,
};

const statusIcons = {
  ok: CheckCircle2,
  failed: AlertCircle,
  checking: LoaderCircle,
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

  return (
    <div className="flex items-start gap-3 border-b py-4 last:border-0">
      <Icon
        aria-hidden="true"
        className={
          status === "checking"
            ? "size-5 animate-spin text-muted-foreground"
            : status === "ok"
              ? "size-5 text-emerald-600"
              : "size-5 text-destructive"
        }
      />
      <div className="min-w-0">
        <p className="font-medium">{label}</p>
        <p className="text-sm text-muted-foreground">{detail}</p>
      </div>
      <span className="ml-auto text-xs uppercase text-muted-foreground">
        {status}
      </span>
    </div>
  );
}

function DiagnosticsPage() {
  const [results, setResults] = useState<Diagnostics>(initialResults);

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
      const response = await fetch("/favicon.ico", {
        method: "HEAD",
        cache: "no-store",
        credentials: "omit",
        signal: controller.signal,
      });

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
    ? new Date(results.checkedAt).toLocaleString()
    : "Checking...";

  return (
    <>
      <PageHeader
        title="Network diagnostics"
        subtitle="Check this device's connection to the website."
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
              Checks run in your browser. They do not collect passwords,
              tokens, or personal data.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <StatusRow
              label="Device network"
              status={results.network}
              detail="The browser online signal does not guarantee internet access."
            />
            <StatusRow
              label="Secure HTTPS"
              status={results.https}
              detail={`Current page protocol: ${protocol}`}
            />
            <StatusRow
              label="Website response"
              status={results.app}
              detail="Checks this website's public favicon endpoint."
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
            <CardTitle>Mobile data troubleshooting</CardTitle>
            <CardDescription>
              A DNS failure happens before this page loads. This page cannot
              test or repair a carrier DNS resolver.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>1. Compare the same address on Wi-Fi and mobile data.</p>
            <p>2. Try another trusted network or DNS resolver if available.</p>
            <p>
              3. Record the network, approximate time, and exact browser error.
              Never share passwords or authentication codes.
            </p>
            <p>
              4. If this page opens but a feature fails, report the page name
              and error. That may be an application or API issue.
            </p>
            <p className="rounded-lg bg-muted p-3 text-foreground">
              This page does not change DNS settings or contact your carrier.
              It cannot prove global website reachability.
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
      "Check your device connection and troubleshoot mobile DNS errors.",
      { path: "/diagnostics", noindex: true },
    ),
  component: DiagnosticsPage,
});
