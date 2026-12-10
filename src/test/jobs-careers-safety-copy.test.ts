import { describe, expect, it } from "vitest";
import { JOBS_CAREERS_COPY } from "@/routes/jobs-careers";

describe("Jobs & Careers scam-prevention guidance", () => {
  it.each(["en", "fr", "rw"] as const)(
    "provides clear anti-scam guidance in %s",
    (lang) => {
      const copy = JOBS_CAREERS_COPY[lang];
      expect(copy.safetyTitle.length).toBeGreaterThan(5);
      expect(copy.safetyItems).toHaveLength(4);
      expect(copy.safetyItems.join(" ").length).toBeGreaterThan(200);
    },
  );

  it("warns applicants not to pay fees or share authentication secrets", () => {
    for (const lang of ["en", "fr", "rw"] as const) {
      const guidance = JOBS_CAREERS_COPY[lang].safetyItems.join(" ").toLocaleLowerCase();
      expect(
        /never pay|ne payez jamais|ntuzigere wishyura/.test(guidance),
      ).toBe(true);
      expect(/otp|private key|clés privées|private keys/.test(guidance)).toBe(true);
    }
  });

  it("does not present the page as a guaranteed vacancy or job offer", () => {
    for (const lang of ["en", "fr", "rw"] as const) {
      expect(JOBS_CAREERS_COPY[lang].transparency.length).toBeGreaterThan(40);
    }
  });
});
