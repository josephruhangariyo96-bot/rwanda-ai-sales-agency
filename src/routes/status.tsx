import { useCallback, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Activity, CircleAlert, RefreshCw, Wifi, WifiOff } from "lucide-react";
import { PageHeader } from "@/components/site/PageHeader";
import { useI18n } from "@/lib/i18n";
import { pageHead } from "@/lib/seo";

type NetworkInformation = {
  effectiveType?: string;
  downlink?: number;
  rtt?: number;
  saveData?: boolean;
};

type DiagnosticState = {
  checkedAt: string;
  online: boolean;
  secure: boolean;
  serviceWorker: "registered" | "supported" | "unavailable" | "checking";
  connection: NetworkInformation | null;
};

const COPY = {
  en: {
    title: "Connection diagnostics",
    subtitle: "A lightweight check of this browser and the current connection.",
    run: "Run check again",
    online: "Browser reports an internet connection",
    offline: "Browser reports that it is offline",
    secure: "Secure HTTPS context",
    insecure: "This page is not in a secure context",
    sw: "Offline support",
    registered: "A service worker is registered",
    supported: "Service workers are supported; none is registered",
    unavailable: "Service workers are unavailable in this browser",
    checking: "Checking…",
    connection: "Connection information",
    type: "Connection type",
    speed: "Estimated downlink",
    latency: "Estimated latency",
    dataSaver: "Data saver",
    yes: "On",
    no: "Off",
    unknown: "Not reported by this browser",
    checked: "Last checked",
    dnsTitle: "If this page does not open",
    dnsBody:
      "A DNS failure happens before this website loads. A page inside the website cannot repair your phone, computer, Wi-Fi router, or mobile carrier DNS settings. Try another network or ask the network provider to check DNS resolution for this hostname.",
    limits:
      "These checks describe this browser only. They do not prove that every route, Supabase service, or external network is reachable.",
  },
  fr: {
    title: "Diagnostic de connexion",
    subtitle: "Vérification légère de ce navigateur et de la connexion actuelle.",
    run: "Relancer le test",
    online: "Le navigateur indique une connexion Internet",
    offline: "Le navigateur indique être hors ligne",
    secure: "Connexion HTTPS sécurisée",
    insecure: "Cette page n’utilise pas un contexte sécurisé",
    sw: "Mode hors ligne",
    registered: "Un service worker est enregistré",
    supported: "Les service workers sont pris en charge, aucun n’est enregistré",
    unavailable: "Les service workers ne sont pas disponibles",
    checking: "Vérification…",
    connection: "Informations de connexion",
    type: "Type de connexion",
    speed: "Débit descendant estimé",
    latency: "Latence estimée",
    dataSaver: "Économie de données",
    yes: "Activée",
    no: "Désactivée",
    unknown: "Non communiqué par ce navigateur",
    checked: "Dernière vérification",
    dnsTitle: "Si cette page ne s’ouvre pas",
    dnsBody:
      "Une erreur DNS survient avant le chargement du site. Une page du site ne peut pas réparer les paramètres DNS du téléphone, de l’ordinateur, du routeur Wi-Fi ou de l’opérateur mobile. Essayez un autre réseau ou demandez à l’opérateur de vérifier la résolution DNS de ce nom d’hôte.",
    limits:
      "Ces tests concernent uniquement ce navigateur. Ils ne prouvent pas que toutes les pages, Supabase ou tous les réseaux externes sont accessibles.",
  },
  rw: {
    title: "Isuzuma ry'uko internet ihagaze",
    subtitle: "Igenzura ryoroshye rya browser n'umuyoboro uri gukoresha.",
    run: "Ongera ugenzure",
    online: "Browser ivuga ko internet ihari",
    offline: "Browser ivuga ko nta internet ihari",
    secure: "Uru rubuga rukoresha HTTPS itekanye",
    insecure: "Uru rubuga ntiruri mu buryo bwizewe bwa HTTPS",
    sw: "Uburyo bwo gufungura offline",
    registered: "Service worker yamaze kwandikwa muri browser",
    supported: "Browser yemera service worker ariko nta yanditswe",
    unavailable: "Service worker ntiboneka muri iyi browser",
    checking: "Birimo kugenzurwa…",
    connection: "Amakuru y'umuyoboro",
    type: "Ubwoko bwa network",
    speed: "Umuvuduko ugereranyije",
    latency: "Gutinda kwa network",
    dataSaver: "Kugabanya ikoreshwa rya internet",
    yes: "Birakora",
    no: "Ntibikora",
    unknown: "Browser ntiyatanze aya makuru",
    checked: "Igihe iheruka kugenzurirwa",
    dnsTitle: "Niba uru rupapuro rudafunguka",
    dnsBody:
      "Ikosa rya DNS ribaho mbere y'uko urubuga rufunguka. Urupapuro rwo muri website ntirushobora guhindura DNS ya telefone, mudasobwa, Wi-Fi cyangwa iya MTN. Gerageza indi network cyangwa usabe uyitanga kugenzura DNS y'iyi aderesi.",
    limits:
      "Iri genzura rireba browser ukoresha gusa. Ntirihamya ko impapuro zose, Supabase cyangwa network zose zo hanze zigerwaho.",
  },
} as const;

function NetworkDiagnosticsPage() {
  const { lang } = useI18n();
  const t = COPY[lang] ?? COPY.en;
  const [state, setState] = useState<DiagnosticState>({
    checkedAt: "",
    online: typeof navigator === "undefined" ? false : navigator.onLine,
    secure: typeof window !== "undefined" && window.isSecureContext,
    serviceWorker: "checking",
    connection: null,
  });

  const runCheck = useCallback(async () => {
    const connection =
      (navigator as Navigator & {
        connection?: NetworkInformation;
      }).connection ?? null;
    let serviceWorker: DiagnosticState["serviceWorker"] = "unavailable";

    if ("serviceWorker" in navigator) {
      try {
        const registration = await navigator.serviceWorker.getRegistration();
        serviceWorker = registration ? "registered" : "supported";
      } catch {
        serviceWorker = "unavailable";
      }
    }

    setState({
      checkedAt: new Date().toISOString(),
      online: navigator.onLine,
      secure: window.isSecureContext,
      serviceWorker,
      connection,
    });
  }, []);

  useEffect(() => {
    void runCheck();
    const updateOnline = () =>
      setState((current) => ({ ...current, online: navigator.onLine }));
    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOnline);

    return () => {
      window.removeEventListener("online", updateOnline);
      window.removeEventListener("offline", updateOnline);
    };
  }, [runCheck]);

  const connection = state.connection;
  const row = (label: string, value: string) => (
    <div
      className={[
        "flex flex-wrap items-start justify-between gap-3 border-b border-border py-3",
        "last:border-0",
      ].join(" ")}
    >
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="max-w-[65%] text-right text-sm font-medium">
        {value}
      </span>
    </div>
  );

  const serviceWorkerLabel =
    state.serviceWorker === "checking"
      ? t.checking
      : state.serviceWorker === "registered"
        ? t.registered
        : state.serviceWorker === "supported"
          ? t.supported
          : t.unavailable;

  return (
    <>
      <PageHeader title={t.title} subtitle={t.subtitle} />
      <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
        <section className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {state.online ? (
                <Wifi className="size-5 text-emerald-600" />
              ) : (
                <WifiOff className="size-5 text-destructive" />
              )}
              <h2 className="font-semibold">
                {state.online ? t.online : t.offline}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => void runCheck()}
              className={[
                "inline-flex min-h-10 items-center gap-2 rounded-lg border border-border",
                "px-3 text-sm font-medium hover:bg-accent",
              ].join(" ")}
            >
              <RefreshCw className="size-4" />
              {t.run}
            </button>
          </div>
          <div className="mt-4">
            {row(t.secure, state.secure ? "HTTPS" : t.insecure)}
            {row(t.sw, serviceWorkerLabel)}
            {row(t.type, connection?.effectiveType ?? t.unknown)}
            {row(
              t.speed,
              connection?.downlink == null
                ? t.unknown
                : `${connection.downlink} Mbps`,
            )}
            {row(
              t.latency,
              connection?.rtt == null ? t.unknown : `${connection.rtt} ms`,
            )}
            {row(
              t.dataSaver,
              connection?.saveData == null
                ? t.unknown
                : connection.saveData
                  ? t.yes
                  : t.no,
            )}
            {row(
              t.checked,
              state.checkedAt
                ? new Date(state.checkedAt).toLocaleString()
                : t.checking,
            )}
          </div>
        </section>
        <section className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center gap-2">
            <CircleAlert className="size-5 text-amber-600" />
            <h2 className="font-semibold">{t.dnsTitle}</h2>
          </div>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            {t.dnsBody}
          </p>
        </section>
        <p className="flex items-start gap-2 text-xs leading-5 text-muted-foreground">
          <Activity className="mt-0.5 size-4 shrink-0" />
          {t.limits}
        </p>
      </main>
    </>
  );
}

export const Route = createFileRoute("/status")({
  head: () =>
    pageHead(
      "Connection diagnostics",
      "Check browser connectivity, HTTPS context, service-worker support and low-bandwidth network hints.",
      { path: "/status" },
    ),
  component: NetworkDiagnosticsPage,
});
