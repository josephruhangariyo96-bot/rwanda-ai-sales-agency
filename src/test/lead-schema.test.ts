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

  it("requires seller categories and fulfilment on the server for seller applications", () => {
    const result = leadSchema.safeParse({
      ...validLead,
      seller_application: "true",
      seller_categories: "",
      seller_fulfilment: "",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.map((issue) => issue.path[0])).toContain("seller_categories");
      expect(result.error.issues.map((issue) => issue.path[0])).toContain("seller_fulfilment");
    }
  });

  it("accepts complete seller application details and rejects unsafe URL schemes", () => {
    const base = {
      ...validLead,
      seller_application: "true",
      seller_categories: "Clothing and accessories",
      seller_fulfilment: "Local delivery",
    };
    expect(leadSchema.safeParse(base).success).toBe(true);
    expect(leadSchema.safeParse({ ...base, seller_website: "javascript:alert(1)" }).success).toBe(false);
    expect(leadSchema.safeParse({ ...base, seller_website: "https://" }).success).toBe(false);
    expect(leadSchema.safeParse({ ...base, seller_website: "https://user:pass@example.com" }).success).toBe(false);
    expect(leadSchema.safeParse({ ...base, seller_website: "https://example.com/catalogue" }).success).toBe(true);
  });

  it("rejects unknown service values", () => {
    expect(leadSchema.safeParse({ ...validLead, service: "admin-access" }).success).toBe(false);
  });

  it("requires role, skills and availability for structured career applications", () => {
    const result = leadSchema.safeParse({
      ...validLead,
      service: "jobs-careers",
      career_application: "true",
      career_role: "",
      career_skills: "",
      career_availability: "",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const paths = result.error.issues.map((issue) => issue.path[0]);
      expect(paths).toContain("career_role");
      expect(paths).toContain("career_skills");
      expect(paths).toContain("career_availability");
    }
  });

  it("accepts complete career details and rejects unsafe portfolio URLs", () => {
    const base = {
      ...validLead,
      service: "jobs-careers",
      career_application: "true",
      career_role: "Sales assistant",
      career_skills: "Customer support, communication and sales",
      career_availability: "Immediately",
    };
    expect(leadSchema.safeParse(base).success).toBe(true);
    expect(leadSchema.safeParse({ ...base, career_portfolio: "javascript:alert(1)" }).success).toBe(false);
    expect(leadSchema.safeParse({ ...base, career_portfolio: "https://" }).success).toBe(false);
    expect(leadSchema.safeParse({ ...base, career_portfolio: "https://user:pass@example.com" }).success).toBe(false);
    expect(leadSchema.safeParse({ ...base, career_portfolio: "https://example.com/profile" }).success).toBe(true);
  });

  it("rejects career application markers on unrelated services", () => {
    expect(leadSchema.safeParse({
      ...validLead,
      service: "seller-onboarding",
      career_application: "true",
      career_role: "Sales assistant",
      career_skills: "Customer support",
      career_availability: "Immediately",
    }).success).toBe(false);
  });

});