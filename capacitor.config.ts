import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "rw.aiworldstudio.agency",
  appName: "Rwanda AI Sales Agency",
  webDir: "www",
  server: {
    // Load the live production site so authentication, AI and payment features
    // continue to use the existing backend.
    url: "https://rwanda-ai-sales-agency.vercel.app",
    cleartext: false
  },
  android: {
    allowMixedContent: false
  }
};

export default config;
