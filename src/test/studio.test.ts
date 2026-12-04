import { describe, expect, it } from "vitest";
import { cleanAdvice } from "@/lib/studio";

describe("studio advice", () => {
  it("drops services the agency does not offer", () => {
    const a = cleanAdvice({ summary: "s", services: [{ id: "whatsapp", why: "w" }, { id: "seo-guarantee", why: "x" }], steps: ["a"], caveats: "c" });
    expect(a?.services.map((s) => s.id)).toEqual(["whatsapp"]);
  });
  it("rejects malformed output", () => {
    expect(cleanAdvice({ summary: 1 })).toBeNull();
  });
});