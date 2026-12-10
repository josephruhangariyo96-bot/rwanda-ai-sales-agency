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
    expect(leadSchema.safeParse({ ...base, seller_website: "javascript:alert(1)" }).success).toBe(
      false,
    );
    expect(leadSchema.safeParse({ ...base, seller_website: "https://" }).success).toBe(false);
    expect(
      leadSchema.safeParse({ ...base, seller_website: "https://user:pass@example.com" }).success,
    ).toBe(false);
    expect(
      leadSchema.safeParse({ ...base, seller_website: "https://example.com/catalogue" }).success,
    ).toBe(true);
  });

  it("accepts a complete optional sample listing and validates its price, currency and image URL", () => {
    const base = {
      ...validLead,
      seller_application: "true",
      seller_categories: "Digital services",
      seller_fulfilment: "Online delivery",
      seller_listing_title: "Business website package",
      seller_listing_category: "Digital services",
      seller_listing_description: "A responsive website for a small business.",
      seller_listing_price: "125.50",
      seller_listing_currency: "USD",
      seller_listing_image: "https://example.com/product.png",
      seller_listing_availability: "Available on request",
    };
    expect(leadSchema.safeParse(base).success).toBe(true);
    expect(
      leadSchema.safeParse({
        ...base,
        seller_listing_price: "",
        seller_listing_currency: "",
      }).success,
    ).toBe(true);
    expect(leadSchema.safeParse({ ...base, seller_listing_price: "1e9" }).success).toBe(false);
    expect(
      leadSchema.safeParse({
        ...base,
        seller_listing_price: "12.50",
        seller_listing_currency: undefined,
      }).success,
    ).toBe(false);
    expect(
      leadSchema.safeParse({ ...base, seller_listing_image: "javascript:alert(1)" }).success,
    ).toBe(false);
    expect(leadSchema.safeParse({ ...base, seller_listing_image: "https://" }).success).toBe(false);
    expect(
      leadSchema.safeParse({
        ...base,
        seller_listing_image: "https://user:pass@example.com/image.png",
      }).success,
    ).toBe(false);
  });

  it("allows a seller application without a sample listing but rejects partial sample details", () => {
    const base = {
      ...validLead,
      seller_application: "true",
      seller_categories: "Clothing",
      seller_fulfilment: "Local delivery",
    };
    expect(leadSchema.safeParse(base).success).toBe(true);
    expect(leadSchema.safeParse({ ...base, seller_listing_title: "T-shirt" }).success).toBe(false);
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
    expect(leadSchema.safeParse({ ...base, career_portfolio: "javascript:alert(1)" }).success).toBe(
      false,
    );
    expect(leadSchema.safeParse({ ...base, career_portfolio: "https://" }).success).toBe(false);
    expect(
      leadSchema.safeParse({ ...base, career_portfolio: "https://user:pass@example.com" }).success,
    ).toBe(false);
    expect(
      leadSchema.safeParse({ ...base, career_portfolio: "https://example.com/profile" }).success,
    ).toBe(true);
  });

  it("rejects career application markers on unrelated services", () => {
    expect(
      leadSchema.safeParse({
        ...validLead,
        service: "seller-onboarding",
        career_application: "true",
        career_role: "Sales assistant",
        career_skills: "Customer support",
        career_availability: "Immediately",
      }).success,
    ).toBe(false);
  });
});
