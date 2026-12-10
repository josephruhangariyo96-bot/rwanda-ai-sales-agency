import { describe, expect, it } from "vitest";

import { Route as jobsCareersRoute } from "@/routes/jobs-careers";

describe("Jobs & Careers route", () => {
  it("exposes a page component and SEO metadata", () => {
    expect(jobsCareersRoute.options.component).toBeTypeOf("function");
    expect(jobsCareersRoute.options.head).toBeTypeOf("function");

    const metadata = jobsCareersRoute.options.head?.({} as never);

    expect(JSON.stringify(metadata)).toContain("Jobs & Careers");
    expect(JSON.stringify(metadata)).toContain("/jobs-careers");
    expect(JSON.stringify(metadata)).toContain("applications do not guarantee employment");
  });
});
