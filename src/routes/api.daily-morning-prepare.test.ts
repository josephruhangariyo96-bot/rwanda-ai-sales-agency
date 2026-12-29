import { describe, expect, it } from "vitest";
import { providerFailure } from "./api.daily-morning-prepare";

describe("Daily Morning provider failure classification", () => {
  it("distinguishes provider timeouts", () => {
    const timeout = Object.assign(new Error("request timed out"), {
      name: "TimeoutError",
    });

    expect(
      providerFailure("GDELT", { status: "rejected", reason: timeout }),
    ).toBe("GDELT: timeout");
  });

  it("records HTTP status codes without exposing response bodies", () => {
    expect(
      providerFailure("Google News RSS", {
        status: "rejected",
        reason: new Error("Google News RSS returned HTTP 429"),
      }),
    ).toBe("Google News RSS: http_429");
  });

  it("classifies network failures and unknown provider errors", () => {
    expect(
      providerFailure("GDELT", {
        status: "rejected",
        reason: new TypeError("fetch failed"),
      }),
    ).toBe("GDELT: network_error");

    expect(
      providerFailure("GDELT", {
        status: "rejected",
        reason: "unexpected",
      }),
    ).toBe("GDELT: provider_error");
  });

  it("distinguishes an empty successful response from a rejected provider", () => {
    expect(
      providerFailure("GDELT", { status: "fulfilled", value: [] }),
    ).toBe("GDELT: no_valid_articles");
  });
});
