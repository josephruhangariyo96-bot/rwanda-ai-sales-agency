import { describe, expect, it } from "vitest";
import { safeProviderFailureCode } from "./mining-telemetry.server";

describe("safeProviderFailureCode", () => {
  it("preserves only a sanitized provider rejection code", () => {
    expect(
      safeProviderFailureCode(
        new Error("ViaBTC provider API rejected request (code 10003)."),
      ),
    ).toBe("provider_code_10003");
    expect(
      safeProviderFailureCode(new Error("F2Pool provider API rejected request (code BAD_KEY).")),
    ).toBe("provider_code_bad_key");
  });

  it("classifies HTTP and timeout failures", () => {
    expect(safeProviderFailureCode(new Error("AntPool request failed (HTTP 403)."))).toBe(
      "http_403",
    );
    const timeout = new Error("request aborted");
    timeout.name = "TimeoutError";
    expect(safeProviderFailureCode(timeout)).toBe("timeout");
  });

  it("does not expose arbitrary response text or credentials", () => {
    expect(
      safeProviderFailureCode(
        new Error("provider API rejected request (code BAD KEY); token=super-secret"),
      ),
    ).toBe("network_or_provider_error");
    expect(safeProviderFailureCode(new Error("network unavailable"))).toBe(
      "network_or_provider_error",
    );
  });
});
