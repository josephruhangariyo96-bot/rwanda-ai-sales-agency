import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "rw.rwandaaisalesagency.app",
  appName: "Rwanda AI Sales Agency",
  webDir: "www",
  server: {
    // Load the production platform so all modules use the shared backend.
    url: "https://rwanda-ai-sales-agency.vercel.app",
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
