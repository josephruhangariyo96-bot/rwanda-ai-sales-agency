import type { WindowsCredentialVaultBridge } from "./windows-credential-vault";

type TauriCore = {
  invoke<T>(command: string, args?: Record<string, unknown>): Promise<T>;
};

type WindowsBridgeWindow = Window & {
  __TAURI__?: { core?: TauriCore };
  cryptoHarvestWindows?: { vault?: WindowsCredentialVaultBridge };
};

/**
 * Installs the narrowly-scoped Windows credential bridge exposed by the Tauri
 * host. The native commands themselves only accept the one fixed credential key.
 * Returns a cleanup function so the bridge is not left behind after unmount.
 */
export function installWindowsCredentialVaultBridge(
  target: WindowsBridgeWindow = window as WindowsBridgeWindow,
): () => void {
  if (!/Windows/i.test(target.navigator.userAgent)) return () => undefined;

  const invoke = target.__TAURI__?.core?.invoke;
  if (typeof invoke !== "function") return () => undefined;

  const vault: WindowsCredentialVaultBridge = {
    platform: "windows",
    credentialGet: (key) => invoke<string | null>("credential_get", { key }),
    credentialSet: (key, value) => invoke<void>("credential_set", { key, value }),
    credentialDelete: (key) => invoke<void>("credential_delete", { key }),
  };

  target.cryptoHarvestWindows = { ...target.cryptoHarvestWindows, vault };
  return () => {
    if (target.cryptoHarvestWindows?.vault === vault) {
      delete target.cryptoHarvestWindows.vault;
      if (Object.keys(target.cryptoHarvestWindows).length === 0) {
        delete target.cryptoHarvestWindows;
      }
    }
  };
}
