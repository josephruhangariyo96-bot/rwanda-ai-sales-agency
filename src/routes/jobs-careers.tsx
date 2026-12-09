import { createFileRoute } from "@tanstack/react-router";
import { BriefcaseBusiness, CheckCircle2, Globe2, ShieldCheck } from "lucide-react";
import { LeadForm } from "@/components/site/LeadForm";
import { PageHeader } from "@/components/site/PageHeader";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/jobs-careers")({
  head: () =>
    pageHead(
      "Jobs & Careers | Rwanda AI Sales Agency",
      "Explore career enquiries and submit your skills profile to Rwanda AI Sales Agency. " +
        "Opportunities are reviewed by the agency team; applications do not guarantee employment.",
      { path: "/jobs-careers" },
    ),
  component: JobsCareers,
});

const principles = [
  {
    icon: Globe2,
    title: "Rwanda and worldwide",
    description: "Share your location and the markets where you can work.",
  },
  {
    icon: BriefcaseBusiness,
    title: "Skills-first review",
    description: "Tell us about your experience, portfolio, skills and availability.",
  },
  {
    icon: ShieldCheck,
    title: "Private review",
    description: "Applications are handled through the agency's existing admin workflow.",
  },
];

function JobsCareers() {
  return (
    <>
      <PageHeader
        title="Jobs & Careers"
        subtitle="Connect your skills with future opportunities across digital business, AI, sales, marketing and technology."
      />
      <section className="mx-auto grid max-w-6xl gap-8 px-4 py-12 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <div
            className="flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary"
          >
            <BriefcaseBusiness className="size-6" />
          </div>
          <h2 className="mt-5 text-2xl font-bold">Introduce yourself to our team</h2>
          <p className="mt-3 text-muted-foreground">
            Use this form to express interest in current or future work with Rwanda AI Sales
            Agency. Include your strongest skills, relevant experience, preferred role, location
            and availability.
          </p>
          <div className="mt-6 space-y-4">
            {principles.map(({ icon: Icon, title, description }) => (
              <div key={title} className="flex gap-3">
                <Icon className="mt-1 size-5 shrink-0 text-primary" />
                <div>
                  <h3 className="font-semibold">{title}</h3>
                  <p className="text-sm text-muted-foreground">{description}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-7 rounded-xl border border-border bg-card p-4 text-sm">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="size-4 text-primary" />
              Transparent application process
            </div>
            <p className="mt-2 text-muted-foreground">
              This is an application and interest form, not a live vacancy board. Submission does
              not guarantee a vacancy, interview, job offer or payment. Never pay a fee to apply
              through this page.
            </p>
          </div>
        </div>
        <div>
          <h2 className="mb-4 text-xl font-semibold">Submit your career enquiry</h2>
          <LeadForm kind="enquiry" defaultService="jobs-careers" />
        </div>
      </section>
    </>
  );
}
