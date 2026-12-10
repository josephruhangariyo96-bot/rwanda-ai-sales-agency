import { describe, expect, it } from "vitest";
import { getLeadServiceOptionLabels } from "@/lib/lead-form-labels";

describe("lead form service option labels", () => {
  it.each([
    ["en", "Seller application (Admin review)", "Jobs & Careers"],
    ["fr", "Candidature vendeur (examen par l’administration)", "Emplois et carrières"],
    ["rw", "Ubusabe bw’umucuruzi (busuzumwa na Admin)", "Akazi n'iterambere ry'umwuga"],
  ] as const)("provides seller and jobs labels in %s", (lang, seller, jobs) => {
    expect(getLeadServiceOptionLabels(lang)).toEqual({
      sellerOptionLabel: seller,
      jobsOptionLabel: jobs,
    });
  });
});
