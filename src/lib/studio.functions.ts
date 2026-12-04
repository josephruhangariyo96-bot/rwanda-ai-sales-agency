import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { studioInputSchema, type StudioResult } from "./studio";

export const getStudioAdvice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => studioInputSchema.parse(d))
  .handler(async ({ data }): Promise<StudioResult> => {
    const { runStudio } = await import("./studio.server");
    return runStudio(data);
  });