import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { studioInputSchema, type StudioResult } from "./studio";
import { studioRequestLimiter } from "./studio-rate-limit";

export const getStudioAdvice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => studioInputSchema.parse(d))
  .handler(async ({ context, data }): Promise<StudioResult> => {
    if (!studioRequestLimiter.allow(context.userId)) {
      return { ok: false, error: "busy" };
    }
    const { runStudio } = await import("./studio.server");
    return runStudio(data);
  });
