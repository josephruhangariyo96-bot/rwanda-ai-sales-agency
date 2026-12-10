import { describe, expect, it } from "vitest";
import { getLeadServiceLabel, getLeadServiceOptions } from "@/lib/admin-lead-services";

describe("admin CRM service filters", () => {
  it("returns unique, sorted service values and ignores empty values", () => {
    expect(
      getLeadServiceOptions([
        "marketing",
        null,
        "jobs-careers",
        "marketing",
        "",
        "seller-onboarding",
      ]),
    ).toEqual(["jobs-careers", "marketing", "seller-onboarding"]);
  });

  it("uses readable labels for known platform modules", () => {
    expect(getLeadServiceLabel("marketing")).toBe("AI Africa Business Hub");
    expect(getLeadServiceLabel("seller-onboarding")).toBe("AI Market seller applications");
    expect(getLeadServiceLabel("jobs-careers")).toBe("Jobs & Careers applications");
  });

  it("formats future module identifiers without corrupting the label", () => {
    expect(getLeadServiceLabel("crypto-harvest_hub")).toBe("Crypto Harvest Hub");
    expect(getLeadServiceLabel("ai-world-studio")).toBe("AI World Studio");
  });
});
