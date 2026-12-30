import { describe, expect, it } from "vitest";
import { isValidCronAuthorization, providerFailure } from "./api.daily-morning-prepare";

describe("Daily Morning provider failure classification", () => {
  it("distinguishes provider timeouts", () => {
    const timeout = Object.assign(new Error("request timed out"), {
      name: "TimeoutError",
    });

    expect(providerFailure("GDELT", { status: "rejected", reason: timeout })).toBe(
      "GDELT: timeout",
    );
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
    expect(providerFailure("GDELT", { status: "fulfilled", value: [] })).toBe(
      "GDELT: no_valid_articles",
    );
  });
});

describe("Daily Morning cron authorization", () => {
  it("accepts the exact configured bearer token", () => {
    expect(isValidCronAuthorization("Bearer test-secret", "test-secret")).toBe(true);
  });

  it("rejects missing, empty, or mismatched credentials", () => {
    expect(isValidCronAuthorization(null, "test-secret")).toBe(false);
    expect(isValidCronAuthorization("Bearer test-secret", undefined)).toBe(false);
    expect(isValidCronAuthorization("Bearer ", "")).toBe(false);
    expect(isValidCronAuthorization("Bearer wrong-secret", "test-secret")).toBe(false);
  });

  it("rejects credentials with a different byte length safely", () => {
    expect(isValidCronAuthorization("Bearer short", "a-much-longer-secret")).toBe(false);
  });

  it("does not accept alternate authorization schemes or extra whitespace", () => {
    expect(isValidCronAuthorization("Basic test-secret", "test-secret")).toBe(false);
    expect(isValidCronAuthorization("Bearer  test-secret", "test-secret")).toBe(false);
    expect(isValidCronAuthorization("Bearer test-secret ", "test-secret")).toBe(false);
  });
});
