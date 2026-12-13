import { z } from "zod";

export const studioInputSchema = z.object({
  goals: z.string().trim().min(10).max(1500),
  budget: z.string().trim().min(1).max(200),
  tools: z.string().trim().max(800).default(""),
  lang: z.enum(["en", "fr", "rw"]),
});
export type StudioInput = z.infer<typeof studioInputSchema>;

export const SERVICE_IDS = ["whatsapp", "chatbot", "marketing", "content", "sales", "automation"] as const;

export type StudioAdvice = {
  summary: string;
  services: { id: (typeof SERVICE_IDS)[number]; why: string }[];
  steps: string[];
  caveats: string;
};

export type StudioResult =
  | { ok: true; advice: StudioAdvice }
  | { ok: false; error: "not_configured" | "signed_out" | "busy" | "credits" | "failed" };

// Reject invisible directional controls and control characters in untrusted model text.
const unsafeModelText = /[\u0000-\u001F\u007F-\u009F\u00AD\u034F\u061C\u200B\u200E\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/u;
const safeModelText = (min: number, max: number) =>
  z.string().trim().min(min).max(max).refine((value) => !unsafeModelText.test(value));

// Validate untrusted model output before rendering it to a customer.
const adviceSchema = z.object({
  summary: safeModelText(10, 800),
  services: z.array(z.object({
    id: z.string(),
    why: safeModelText(8, 600),
  }).strict()).min(1).max(12),
  steps: z.array(safeModelText(5, 400)).min(1).max(6),
  caveats: safeModelText(5, 600),
}).strict();

export function cleanAdvice(raw: unknown): StudioAdvice | null {
  const parsed = adviceSchema.safeParse(raw);
  if (!parsed.success) return null;

  const services = parsed.data.services
    .filter((item): item is { id: (typeof SERVICE_IDS)[number]; why: string } =>
      (SERVICE_IDS as readonly string[]).includes(item.id),
    )
    .filter((item, index, all) =>
      all.findIndex((candidate) => candidate.id === item.id) === index,
    )
    .slice(0, 4);

  if (services.length === 0) return null;

  return {
    summary: parsed.data.summary,
    services,
    steps: parsed.data.steps.slice(0, 6),
    caveats: parsed.data.caveats,
  };
}
