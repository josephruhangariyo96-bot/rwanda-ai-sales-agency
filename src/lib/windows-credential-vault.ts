import type { DesktopCredentialVault } from "./desktop-companion.contract";

export interface WindowsCredentialVaultBridge {
  readonly platform: "windows";
  credentialGet(key: "crypto-harvest-device-credential"): Promise<string | null>;
  credentialSet(key: "crypto-harvest-device-credential", value: string): Promise<void>;
  credentialDelete(key: "crypto-harvest-device-credential"): Promise<void>;
}

declare global {
  interface Window {
    cryptoHarvestWindows?: { vault?: WindowsCredentialVaultBridge };
  }
}

const credentialKey = "crypto-harvest-device-credential" as const;

function assertCredentialValue(value: string): void {
  if (typeof value !== "string" || value.length < 32 || value.length > 4096) {
    throw new Error("The paired-device credential has an invalid format.");
  }
}

export function createWindowsCredentialVault(bridge: WindowsCredentialVaultBridge): DesktopCredentialVault {
  if (bridge.platform !== "windows") throw new Error("The native credential bridge is not a Windows host.");
  return {
    get: async (key) => {
      if (key !== credentialKey) throw new Error("Unsupported credential key.");
      const value = await bridge.credentialGet(credentialKey);
      if (value !== null) assertCredentialValue(value);
      return value;
    },
    set: async (key, value) => {
      if (key !== credentialKey) throw new Error("Unsupported credential key.");
      assertCredentialValue(value);
      await bridge.credentialSet(credentialKey, value);
    },
    delete: async (key) => {
      if (key !== credentialKey) throw new Error("Unsupported credential key.");
      await bridge.credentialDelete(credentialKey);
    },
  };
}

export function getWindowsCredentialVault(): DesktopCredentialVault {
  const bridge = typeof window === "undefined" ? undefined : window.cryptoHarvestWindows?.vault;
  if (!bridge) throw new Error("Windows desktop credential storage is unavailable in this browser session.");
  return createWindowsCredentialVault(bridge);
}
