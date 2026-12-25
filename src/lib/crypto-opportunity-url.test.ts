import { describe, expect, it } from "vitest";
import { getSafeOpportunityUrl } from "@/lib/crypto-opportunity-url";

describe("getSafeOpportunityUrl", () => {
  it("accepts valid HTTPS provider URLs", () => {
    expect(getSafeOpportunityUrl("https://example.com/start")).toBe(
      "https://example.com/start",
    );
  });

  it("rejects insecure or malformed URLs", () => {
    expect(getSafeOpportunityUrl("http://example.com")).toBeNull();
    expect(getSafeOpportunityUrl("javascript:alert(1)")).toBeNull();
    expect(getSafeOpportunityUrl("not a url")).toBeNull();
  });
});
