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

// Keeps only known service ids and trims model output to safe sizes.
export function cleanAdvice(raw: unknown): StudioAdvice | null {
  const s = z.object({
    summary: z.string(),
    services: z.array(z.object({ id: z.string(), why: z.string() })),
    steps: z.array(z.string()),
    caveats: z.string(),
  }).safeParse(raw);
  if (!s.success) return null;
  const services = s.data.services
    .filter((x): x is { id: (typeof SERVICE_IDS)[number]; why: string } => (SERVICE_IDS as readonly string[]).includes(x.id))
    .slice(0, 4)
    .map((x) => ({ id: x.id, why: x.why.slice(0, 600) }));
  return { summary: s.data.summary.slice(0, 800), services, steps: s.data.steps.slice(0, 6).map((x) => x.slice(0, 400)), caveats: s.data.caveats.slice(0, 600) };
}