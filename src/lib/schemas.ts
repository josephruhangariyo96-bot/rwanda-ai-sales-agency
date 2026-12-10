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
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
};

export const leadSchema = z.object({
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
  seller_website: optText(500).refine((value) => !value || isSafeHttpUrl(value), "Use a valid public http(s) URL"),
  seller_prices: optText(160),
  seller_fulfilment: optText(240),
  seller_support: optText(160),
  career_application: z.literal("true").optional(),
  career_role: optText(120),
  career_skills: optText(600),
  career_experience: optText(400),
  career_availability: optText(120),
  career_portfolio: optText(500).refine((value) => !value || isSafeHttpUrl(value), "Use a valid public http(s) URL"),
}).superRefine((data, ctx) => {
  if (data.seller_application === "true" && data.service !== "seller-onboarding") {
    ctx.addIssue({ code: "custom", path: ["service"], message: "Seller applications must use seller-onboarding" });
  }
  if (data.seller_application === "true" && !data.seller_categories) {
    ctx.addIssue({ code: "custom", path: ["seller_categories"], message: "Product or service categories are required" });
  }
  if (data.seller_application === "true" && !data.seller_fulfilment) {
    ctx.addIssue({ code: "custom", path: ["seller_fulfilment"], message: "Fulfilment method is required" });
  }
  if (data.career_application === "true" && data.service !== "jobs-careers") {
    ctx.addIssue({ code: "custom", path: ["service"], message: "Career applications must use jobs-careers" });
  }
  if (data.career_application === "true" && !data.career_role) {
    ctx.addIssue({ code: "custom", path: ["career_role"], message: "Preferred role is required" });
  }
  if (data.career_application === "true" && !data.career_skills) {
    ctx.addIssue({ code: "custom", path: ["career_skills"], message: "Key skills are required" });
  }
  if (data.career_application === "true" && !data.career_availability) {
    ctx.addIssue({ code: "custom", path: ["career_availability"], message: "Availability is required" });
  }
});
export type LeadInput = z.input<typeof leadSchema>;

export const paymentCreateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(255),
  phone: optText(40),
  plan: z.enum(PLAN_KEYS),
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
