import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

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
  plugins: [
    cloudflare({ viteEnvironment: { name: "ssr" } }),
    tanstackStart(),
    tailwindcss(),
    react(),
    tsconfigPaths(),
    pwaHead,
  ],
});
