export interface CryptoReceivingConfig {
  enabled: boolean | null | undefined;
  asset: string | null | undefined;
  network: string | null | undefined;
  wallet: string | null | undefined;
}

export function isUsdtTrc20ReceivingEnabled(config: CryptoReceivingConfig): boolean {
  return (
    config.enabled === true &&
    config.asset === "USDT" &&
    config.network === "TRC20" &&
    /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(config.wallet ?? "")
  );
}
