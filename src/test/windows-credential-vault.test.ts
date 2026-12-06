import { createWindowsCredentialVault, type WindowsCredentialVaultBridge } from "@/lib/windows-credential-vault";

describe("Windows credential vault bridge", () => {
  const credential = "a".repeat(64);
  const createBridge = (): WindowsCredentialVaultBridge => ({
    platform: "windows",
    credentialGet: vi.fn().mockResolvedValue(credential),
    credentialSet: vi.fn().mockResolvedValue(undefined),
    credentialDelete: vi.fn().mockResolvedValue(undefined),
  });

  it("reads, writes, and deletes only the paired-device credential", async () => {
    const bridge = createBridge();
    const vault = createWindowsCredentialVault(bridge);
    await expect(vault.get("crypto-harvest-device-credential")).resolves.toBe(credential);
    await vault.set("crypto-harvest-device-credential", credential);
    await vault.delete("crypto-harvest-device-credential");
    expect(bridge.credentialGet).toHaveBeenCalledWith("crypto-harvest-device-credential");
    expect(bridge.credentialSet).toHaveBeenCalledWith("crypto-harvest-device-credential", credential);
    expect(bridge.credentialDelete).toHaveBeenCalledWith("crypto-harvest-device-credential");
  });

  it("rejects malformed credentials before passing them to the native host", async () => {
    const bridge = createBridge();
    const vault = createWindowsCredentialVault(bridge);
    await expect(vault.set("crypto-harvest-device-credential", "short")).rejects.toThrow(/format/i);
    expect(bridge.credentialSet).not.toHaveBeenCalled();
  });

  it("rejects a bridge for another operating system", () => {
    const bridge = { ...createBridge(), platform: "linux" } as unknown as WindowsCredentialVaultBridge;
    expect(() => createWindowsCredentialVault(bridge)).toThrow(/Windows/i);
  });
});
