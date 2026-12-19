import { z } from "zod";
import { LANGS, PLAN_KEYS, SERVICE_KEYS } from "./i18n-dict";
import { TX_HASH } from "./payments";

const emptyToUndefined = (value?: string) => value || undefined;
const optText = (max: number) => z.string().trim().max(max).optional().transform(emptyToUndefined);
const leadServiceKeys = [...SERVICE_KEYS, "seller-onboarding", "jobs-careers", "other"] as const;
const normalizeEmptyService = (value: unknown) => (value === "" ? undefined : value);
const leadServiceSchema = z.enum(leadServiceKeys).optional();
const isSafeHttpUrl = (value: string) => {
  try {
    const url = new URL(value);
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
};

export const leadSchema = z
  .object({
    kind: z.enum(["enquiry", "brief"]),
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email().max(255),
    phone: optText(40),
    company: optText(120),
    country: optText(80),
    service: z.preprocess(normalizeEmptyService, leadServiceSchema),
    budget: optText(60),
    timeline: optText(60),
    message: z.string().trim().min(10).max(3000),
    language: z.enum(LANGS),
    consent: z.literal(true),
    website: z.string().max(0).optional(), // honeypot: must stay empty
    seller_application: z.literal("true").optional(),
    seller_categories: optText(240),
    seller_website: optText(500).refine(
      (value) => !value || isSafeHttpUrl(value),
      "Use a valid public http(s) URL",
    ),
    seller_prices: optText(160),
    seller_fulfilment: optText(240),
    seller_support: optText(160),
    seller_listing_title: optText(120),
    seller_listing_category: optText(100),
    seller_listing_description: optText(600),
    seller_listing_price: z
      .string()
      .trim()
      .max(16)
      .optional()
      .transform(emptyToUndefined)
      .refine(
        (value) =>
          !value || (/^(?:0|[1-9]\d{0,7})(?:\.\d{1,2})?$/.test(value) && Number(value) > 0),
        "Use a valid positive price",
      ),
    seller_listing_currency: z.preprocess(
      normalizeEmptyService,
      z.enum(["RWF", "USD", "EUR", "GBP"]).optional(),
    ),
    seller_listing_image: optText(500).refine(
      (value) => !value || isSafeHttpUrl(value),
      "Use a valid public http(s) URL",
    ),
    seller_listing_availability: optText(120),
    career_application: z.literal("true").optional(),
    career_role: optText(120),
    career_skills: optText(600),
    career_experience: optText(400),
    career_availability: optText(120),
    career_portfolio: optText(500).refine(
      (value) => !value || isSafeHttpUrl(value),
      "Use a valid public http(s) URL",
    ),
  })
  .superRefine((data, ctx) => {
    if (data.seller_application === "true" && data.service !== "seller-onboarding") {
      ctx.addIssue({
        code: "custom",
        path: ["service"],
        message: "Seller applications must use seller-onboarding",
      });
    }
    if (data.seller_application === "true" && !data.seller_categories) {
      ctx.addIssue({
        code: "custom",
        path: ["seller_categories"],
        message: "Product or service categories are required",
      });
    }
    if (data.seller_application === "true" && !data.seller_fulfilment) {
      ctx.addIssue({
        code: "custom",
        path: ["seller_fulfilment"],
        message: "Fulfilment method is required",
      });
    }
    const hasSampleListing = Boolean(
      data.seller_listing_title ||
      data.seller_listing_category ||
      data.seller_listing_description ||
      data.seller_listing_price ||
      data.seller_listing_currency ||
      data.seller_listing_image ||
      data.seller_listing_availability,
    );
    if (
      hasSampleListing &&
      (data.seller_application !== "true" || data.service !== "seller-onboarding")
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["service"],
        message: "Sample listings are only allowed with seller applications",
      });
    }
    if (hasSampleListing && !data.seller_listing_title) {
      ctx.addIssue({
        code: "custom",
        path: ["seller_listing_title"],
        message: "Sample listing title is required",
      });
    }
    if (hasSampleListing && !data.seller_listing_category) {
      ctx.addIssue({
        code: "custom",
        path: ["seller_listing_category"],
        message: "Sample listing category is required",
      });
    }
    if (hasSampleListing && !data.seller_listing_description) {
      ctx.addIssue({
        code: "custom",
        path: ["seller_listing_description"],
        message: "Sample listing description is required",
      });
    }
    if (data.seller_listing_price && !data.seller_listing_currency) {
      ctx.addIssue({
        code: "custom",
        path: ["seller_listing_currency"],
        message: "Choose a currency for the sample price",
      });
    }
    if (data.career_application === "true" && data.service !== "jobs-careers") {
      ctx.addIssue({
        code: "custom",
        path: ["service"],
        message: "Career applications must use jobs-careers",
      });
    }
    if (data.career_application === "true" && !data.career_role) {
      ctx.addIssue({
        code: "custom",
        path: ["career_role"],
        message: "Preferred role is required",
      });
    }
    if (data.career_application === "true" && !data.career_skills) {
      ctx.addIssue({ code: "custom", path: ["career_skills"], message: "Key skills are required" });
    }
    if (data.career_application === "true" && !data.career_availability) {
      ctx.addIssue({
        code: "custom",
        path: ["career_availability"],
        message: "Availability is required",
      });
    }
  });
export type LeadInput = z.input<typeof leadSchema>;

export const paymentCreateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(255),
  phone: optText(40),
  plan: z.enum([...PLAN_KEYS, "mining_starter", "mining_professional", "mining_monthly"]),
  method: z.enum(["momo", "crypto"]).default("momo"),
  consent: z.literal(true),
  website: z.string().max(0).optional(),
});

export const paymentProofSchema = z.object({
  reference: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^RAS-[A-Z0-9]{6}$/),
  email: z.string().trim().email().max(255),
  payerMomoNumber: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ]{9,16}$/),
  transactionId: z
    .string()
    .trim()
    .min(4)
    .max(40)
    .regex(/^[A-Za-z0-9.-]+$/),
});

export const cryptoProofSchema = z.object({
  reference: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^RAS-[A-Z0-9]{6}$/),
  email: z.string().trim().email().max(255),
  txHash: z.string().trim().regex(TX_HASH),
});


// prettier-ignore
export const jobsEmployerRegistrationSchema = z.object({
  employerName: z.string().trim().min(2).max(100),
  employerEmail: z.string().trim().email().max(255),
  employerPhone: optText(40),
  companyName: optText(120),
  candidateName: z.string().trim().min(2).max(120),
  candidateEmail: z.string().trim().email().max(255),
  candidatePhone: optText(40),
  method: z.enum(["momo", "crypto"]),
  consent: z.literal(true),
  website: z.string().max(0).optional(),
});

// prettier-ignore
export const jobsEmployerLookupSchema = z.object({
  reference: z.string().trim().toUpperCase().regex(/^RAS-[A-Z0-9]{6}$/),
  email: z.string().trim().email().max(255),
});

// prettier-ignore
export const jobsEmployerDetailsSchema = jobsEmployerLookupSchema.extend({
  jobTitle: z.string().trim().min(3).max(160),
  jobLocation: z.string().trim().min(2).max(160),
  employmentType: z.enum(["full_time", "part_time", "contract", "temporary", "internship"]),
  jobDescription: z.string().trim().min(30).max(5000),
  jobRequirements: z.string().trim().min(10).max(3000),
  salaryRange: optText(120),
  applicationDeadline: optText(10),
  applicationInstructions: optText(2000),
});

export const marketplaceOrderSchema = z.object({
  customerName: z.string().trim().min(2).max(120),
  customerEmail: z.string().trim().email().max(254),
  customerPhone: optText(30),
  service: z.enum([
    "ai-chatbot",
    "sales-automation",
    "content-package",
    "business-website",
    "whatsapp-workflow",
  ]),
  description: z.string().trim().min(10).max(2000),
  quantity: z.number().int().min(1).max(20),
  consent: z.literal(true),
  preferredPaymentMethod: z.enum(["momo", "crypto"]),
});

export const marketplaceQuoteLookupSchema = z.object({
  orderNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^RAS-REQ-[A-Z0-9]{12}$/),
  customerEmail: z
    .string()
    .trim()
    .email()
    .max(254)
    .transform((value) => value.toLowerCase()),
});

export const marketplaceQuoteResponseSchema = marketplaceQuoteLookupSchema.extend({
  decision: z.enum(["accepted", "rejected"]),
});
