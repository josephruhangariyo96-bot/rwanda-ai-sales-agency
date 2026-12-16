import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertModuleAccess } from "@/lib/module-access";
import { studioInputSchema, type StudioResult } from "./studio";
import { studioRequestLimiter } from "./studio-rate-limit";

export const getStudioAdvice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => studioInputSchema.parse(d))
  .handler(async ({ context, data }): Promise<StudioResult> => {
    await assertModuleAccess(context.supabase, "ai_world_studio");
    if (!studioRequestLimiter.allow(context.userId)) {
      return { ok: false, error: "busy" };
    }
    const { runStudio } = await import("./studio.server");
    return runStudio(data);
  });
