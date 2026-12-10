import { describe, expect, it } from "vitest";
import { leadSchema } from "@/lib/schemas";

const validLead = {
  kind: "enquiry",
  name: "Test Seller",
  email: "seller@example.com",
  service: "seller-onboarding",
  message: "I would like to apply as a marketplace seller.",
  language: "en",
  consent: true,
  website: "",
};

describe("lead schema service validation", () => {
  it.each([
    "whatsapp",
    "chatbot",
    "marketing",
    "content",
    "sales",
    "automation",
    "seller-onboarding",
    "jobs-careers",
    "other",
  ])("accepts supported service %s", (service) => {
    expect(leadSchema.safeParse({ ...validLead, service }).success).toBe(true);
  });

  it("treats an empty service selection as omitted", () => {
    const result = leadSchema.safeParse({ ...validLead, service: "" });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.service).toBeUndefined();
  });

  it("rejects unknown service values", () => {
    expect(leadSchema.safeParse({ ...validLead, service: "admin-access" }).success).toBe(
      false,
    );
  });
});
