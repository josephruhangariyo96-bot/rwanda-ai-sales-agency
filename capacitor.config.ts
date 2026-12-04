import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "rw.aiworldstudio.agency",
  appName: "Rwanda AI Sales Agency",
  webDir: "www",
  server: {
    // The native shell loads the existing production website so that
    // authentication, AI features and payment flows remain on the same backend.
    url: "https://rwanda-ai-sales-agency.vercel.app",
    cleartext: false
  },
  android: {
    allowMixedContent: false
  }
};

export default config;
