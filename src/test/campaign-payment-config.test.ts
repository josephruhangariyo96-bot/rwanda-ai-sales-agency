import { describe, expect, it } from "vitest";
import { isUsdtTrc20ReceivingEnabled } from "@/lib/campaign-payment-config";

const wallet = "TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE";

describe("campaign USDT receiving configuration", () => {
  it("enables only a configured USDT TRC20 wallet", () => {
    expect(isUsdtTrc20ReceivingEnabled({ enabled: true, asset: "USDT", network: "TRC20", wallet })).toBe(true);
  });

  it.each([
    { enabled: false, asset: "USDT", network: "TRC20", wallet },
    { enabled: true, asset: "BTC", network: "TRC20", wallet },
    { enabled: true, asset: "USDT", network: "ERC20", wallet },
    { enabled: true, asset: "USDT", network: "TRC20", wallet: "not-a-wallet" },
    { enabled: true, asset: "USDT", network: "TRC20", wallet: null },
  ])("rejects disabled, mismatched, or invalid receiving settings", (config) => {
    expect(isUsdtTrc20ReceivingEnabled(config)).toBe(false);
  });
});
