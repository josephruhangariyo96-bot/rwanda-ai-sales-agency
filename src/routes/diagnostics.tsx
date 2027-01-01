import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/site/PageHeader";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/seo";

function DiagnosticsPage() {
  const [network, setNetwork] = useState("Not checked");
  const [https, setHttps] = useState("Not checked");

  function runChecks() {
    setNetwork(navigator.onLine ? "Browser reports online" : "Browser reports offline");
    setHttps(window.location.protocol === "https:" ? "Secure HTTPS" : "HTTPS unavailable");
  }

  return (
    <>
      <PageHeader title="Network diagnostics" subtitle="Check this device's connection." />
      <main className="mx-auto max-w-3xl space-y-6 px-4 py-10">
        <section className="space-y-3 rounded-lg border p-4">
          <h2 className="text-lg font-semibold">Connection checks</h2>
          <p>Network: {network}</p>
          <p>Security: {https}</p>
          <Button onClick={runChecks} variant="outline">Run checks</Button>
        </section>
        <section className="space-y-3 rounded-lg border p-4">
          <h2 className="text-lg font-semibold">Mobile data troubleshooting</h2>
          <p>Compare the website on Wi-Fi and mobile data.</p>
          <p>Try another trusted network or DNS resolver if available.</p>
          <p>Record the network, approximate time, and exact browser error.</p>
          <p>
            A DNS failure prevents this page from loading, so this page cannot
            test or repair a carrier DNS resolver.
          </p>
          <p>Never share passwords or authentication codes when reporting an error.</p>
        </section>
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
