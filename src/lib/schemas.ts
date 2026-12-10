import { z } from "zod";
import { LANGS, PLAN_KEYS, SERVICE_KEYS } from "./i18n-dict";
import { TX_HASH } from "./payments";

const emptyToUndefined = (value?: string) => value || undefined;
const optText = (max: number) => z.string().trim().max(max).optional().transform(emptyToUndefined);
const leadServiceKeys = [...SERVICE_KEYS, "seller-onboarding", "jobs-careers", "other"] as const;
const normalizeEmptyService = (value: unknown) => (value === "" ? undefined : value);
const leadServiceSchema = z.enum(leadServiceKeys).optional();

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
