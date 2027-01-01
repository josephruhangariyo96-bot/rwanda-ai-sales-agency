import { createElement, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/site/PageHeader";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/seo";

function DiagnosticsPage() {
  const [network, setNetwork] = useState("Not checked");
  const [https, setHttps] = useState("Not checked");
  const runChecks = () => {
    setNetwork(navigator.onLine ? "Browser reports online" : "Browser reports offline");
    setHttps(window.location.protocol === "https:" ? "Secure HTTPS" : "HTTPS unavailable");
  };
  const paragraph = (value: string) => createElement("p", null, value);

  return createElement(
    "main",
    { className: "mx-auto max-w-3xl space-y-6 px-4 py-10" },
    createElement(PageHeader, {
      title: "Network diagnostics",
      subtitle: "Check this device's connection.",
    }),
    createElement(
      "section",
      { className: "space-y-3 rounded-lg border p-4" },
      createElement("h2", { className: "text-lg font-semibold" }, "Connection checks"),
      paragraph(`Network: ${network}`),
      paragraph(`Security: ${https}`),
      createElement(Button, { onClick: runChecks, variant: "outline" }, "Run checks"),
    ),
    createElement(
      "section",
      { className: "space-y-3 rounded-lg border p-4" },
      createElement("h2", { className: "text-lg font-semibold" }, "Mobile data troubleshooting"),
      paragraph("Compare the website on Wi-Fi and mobile data."),
      paragraph("Try another trusted network or DNS resolver if available."),
      paragraph("Record the network, approximate time, and exact browser error."),
      paragraph(
        "A DNS failure prevents this page from loading, so this page cannot test or repair a carrier DNS resolver.",
      ),
      paragraph("Never share passwords or authentication codes when reporting an error."),
    ),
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
