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

// Validate untrusted model output before rendering it to a customer.
const adviceSchema = z.object({
  summary: z.string().trim().min(10).max(800),
  services: z.array(z.object({
    id: z.string(),
    why: z.string().trim().min(8).max(600),
  })).min(1).max(12),
  steps: z.array(z.string().trim().min(5).max(400)).min(1).max(6),
  caveats: z.string().trim().min(5).max(600),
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
