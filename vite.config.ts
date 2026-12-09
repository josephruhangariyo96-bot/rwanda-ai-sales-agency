// @lovable.dev/vite-tanstack-config already includes the required framework plugins.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

const pwaHead = {
  name: "rwanda-ai-pwa-head",
  transformIndexHtml(html: string) {
    const tags = `
      <link rel="manifest" href="/manifest.webmanifest">
      <meta name="theme-color" content="#0b1020">
      <meta name="mobile-web-app-capable" content="yes">
      <meta name="apple-mobile-web-app-capable" content="yes">
      <meta name="apple-mobile-web-app-title" content="Rwanda AI">
      <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
      <script defer src="/pwa-install.js"></script>
    `;
    return html.includes("</head>") ? html.replace("</head>", tags + "</head>") : html;
  },
};

export default defineConfig({
  // Keep custom Vite hooks in the wrapper-documented Vite options object.
  vite: { plugins: [pwaHead] },
  tanstackStart: {
    // Explicitly pin the documented defaults relative to srcDirectory ("src").
    // This diagnostic verifies whether the wrapper forwards Start router options.
    router: {
      routesDirectory: "routes",
      generatedRouteTree: "routeTree.gen.ts",
    },
    server: { entry: "server" },
  },
});
