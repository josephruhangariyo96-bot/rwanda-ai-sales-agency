import { installWindowsCredentialVaultBridge } from "@/lib/install-windows-credential-vault-bridge";

describe("Windows Tauri credential bridge installation", () => {
  const key = "crypto-harvest-device-credential" as const;

  it("connects the fixed frontend vault calls to the native Tauri commands on Windows", async () => {
    const invoke = vi.fn()
      .mockResolvedValueOnce("a".repeat(64))
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(undefined);
    const target = {
      navigator: { userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
      __TAURI__: { core: { invoke } },
    } as unknown as Window;

    const cleanup = installWindowsCredentialVaultBridge(target);
    const vault = (target as Window & { cryptoHarvestWindows?: { vault?: import("@/lib/windows-credential-vault").WindowsCredentialVaultBridge } }).cryptoHarvestWindows?.vault;

    expect(vault).toBeDefined();
    await expect(vault!.credentialGet(key)).resolves.toBe("a".repeat(64));
    await vault!.credentialSet(key, "b".repeat(64));
    await vault!.credentialDelete(key);
    expect(invoke.mock.calls).toEqual([
      ["credential_get", { key }],
      ["credential_set", { key, value: "b".repeat(64) }],
      ["credential_delete", { key }],
    ]);

    cleanup();
    expect((target as Window & { cryptoHarvestWindows?: unknown }).cryptoHarvestWindows).toBeUndefined();
  });

  it("does not install the native bridge in an ordinary browser", () => {
    const target = {
      navigator: { userAgent: "Mozilla/5.0 (X11; Linux x86_64)" },
      __TAURI__: { core: { invoke: vi.fn() } },
    } as unknown as Window;

    installWindowsCredentialVaultBridge(target);
    expect((target as Window & { cryptoHarvestWindows?: unknown }).cryptoHarvestWindows).toBeUndefined();
  });

  it("does not install when the Tauri invoke API is unavailable", () => {
    const target = {
      navigator: { userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
    } as unknown as Window;

    installWindowsCredentialVaultBridge(target);
    expect((target as Window & { cryptoHarvestWindows?: unknown }).cryptoHarvestWindows).toBeUndefined();
  });
});
