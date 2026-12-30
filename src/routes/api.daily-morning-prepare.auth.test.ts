import { describe, expect, it } from "vitest";
import {
  isValidCronAuthorization,
} from "./api.daily-morning-prepare";

describe("Daily Morning cron authorization", () => {
  it("accepts the exact configured bearer token", () => {
    expect(
      isValidCronAuthorization(
        "Bearer test-cron-secret",
        "test-cron-secret",
      ),
    ).toBe(true);
  });

  it("rejects incorrect bearer tokens", () => {
    expect(
      isValidCronAuthorization(
        "Bearer wrong-secret",
        "test-cron-secret",
      ),
    ).toBe(false);
  });

  it("rejects missing or empty credentials", () => {
    expect(
      isValidCronAuthorization(null, "test-cron-secret"),
    ).toBe(false);
    expect(
      isValidCronAuthorization("", "test-cron-secret"),
    ).toBe(false);
    expect(
      isValidCronAuthorization(
        "Bearer test-cron-secret",
        undefined,
      ),
    ).toBe(false);
  });

  it("rejects tokens with a different byte length", () => {
    expect(
      isValidCronAuthorization("Bearer x", "test-cron-secret"),
    ).toBe(false);
    expect(
      isValidCronAuthorization(
        "Bearer test-cron-secret-extra",
        "test-cron-secret",
      ),
    ).toBe(false);
  });
});
