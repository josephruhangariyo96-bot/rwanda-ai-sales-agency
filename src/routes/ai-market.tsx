import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowRight, Bot, CheckCircle2, Clapperboard, Code2, MessageSquareText, Search, Workflow } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/site/PageHeader";
import { pageHead } from "@/lib/seo";

type Category = "all" | "automation" | "content" | "web";
const categories: { id: Category; label: string }[] = [
  { id: "all", label: "All services" },
  { id: "automation", label: "AI & automation" },
  { id: "content", label: "Content & marketing" },
  { id: "web", label: "Websites & software" },
];

const services = [
  {
    id: "ai-chatbot",
    category: "automation" as const,
    icon: Bot,
    name: "AI customer-support assistant",
    summary: "A helpful assistant for common customer questions, service information and enquiry capture.",
    includes: ["Use-case and FAQ discovery", "Conversation flow and tone setup", "Website integration scope and handover"],
    availability: "Custom project enquiry",
  },
  {
    id: "sales-automation",
    category: "automation" as const,
    icon: Workflow,
    name: "Lead capture and sales automation",
    summary: "Organise incoming enquiries and create consistent follow-up workflows for your sales team.",
    includes: ["Lead journey mapping", "Form and notification workflow", "Follow-up and handover plan"],
    availability: "Custom project enquiry",
  },
  {
    id: "content-package",
    category: "content" as const,
    icon: Clapperboard,
    name: "AI-assisted content package",
    summary: "Prepare clear marketing content for your products, services and digital campaigns.",
    includes: ["Social post and ad copy drafts", "Product descriptions and campaign ideas", "Review and editing handover"],
    availability: "Custom service enquiry",
  },
  {
    id: "business-website",
    category: "web" as const,
    icon: Code2,
    name: "Business website or landing page",
    summary: "A mobile-friendly online presence designed to explain your offer and help customers contact you.",
    includes: ["Page and content structure", "Responsive website implementation scope", "Contact and enquiry flow"],
    availability: "Scoped project enquiry",
  },
  {
    id: "whatsapp-workflow",
    category: "automation" as const,
    icon: MessageSquareText,
    name: "WhatsApp Business workflow planning",
    summary: "Plan a practical WhatsApp customer journey, from first message to a clear next step.",
    includes: ["Customer journey and opt-in requirements", "Message template planning", "Provider and compliance checklist"],
    availability: "Planning enquiry; provider activation subject to approval",
  },
];

export const Route = createFileRoute("/ai-market")({
  head: () => pageHead(
    "AI Market | Digital Services from Rwanda",
    "Explore AI automation, content marketing, WhatsApp workflow planning and website services from Rwanda AI Sales Agency.",
    { path: "/ai-market" },
  ),
  component: AIMarketPage,
});

function AIMarketPage() {
  const [category, setCategory] = useState<Category>("all");
  const [search, setSearch] = useState("");
  const visibleServices = useMemo(() => {
    const term = search.trim().toLowerCase();
    return services.filter((service) => {
      const categoryMatch = category === "all" || service.category === category;
      const textMatch = !term || [service.name, service.summary, ...service.includes].join(" ").toLowerCase().includes(term);
      return categoryMatch && textMatch;
    });
  }, [category, search]);

  return (
    <>
      <PageHeader
        title="AI Market"
        subtitle="A practical catalogue of digital services from Rwanda AI Sales Agency. Explore an offer and request a tailored scope before committing."
      />
      <section className="mx-auto max-w-6xl px-4 py-10">
        <div className="rounded-3xl border border-primary/25 bg-primary/5 p-6 sm:p-8">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">Built in Rwanda · Serving global customers</p>
          <h2 className="mt-3 max-w-3xl text-3xl font-bold sm:text-4xl">Find practical digital services for your next step.</h2>
          <p className="mt-4 max-w-2xl text-muted-foreground">This first release is a service catalogue, not an open multi-vendor checkout marketplace. Every project starts with an enquiry, scope review and written quotation.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild><Link to="/brief">Describe your project <ArrowRight className="ml-2 size-4" /></Link></Button>
            <Button asChild variant="outline"><Link to="/pricing">View agency pricing</Link></Button>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter services by category">
            {categories.map((item) => (
              <button key={item.id} type="button" onClick={() => setCategory(item.id)} aria-pressed={category === item.id}
                className={`rounded-full border px-4 py-2 text-sm font-medium transition-colors ${category === item.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground"}`}>
                {item.label}
              </button>
            ))}
          </div>
          <label className="relative block w-full md:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search services" aria-label="Search services"
              className="h-10 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" />
          </label>
        </div>

        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {visibleServices.map((service) => {
            const Icon = service.icon;
            return (
              <article key={service.id} className="flex flex-col rounded-2xl border border-border bg-card p-6">
                <div className="flex items-start gap-3">
                  <span className="rounded-xl bg-primary/10 p-3 text-primary"><Icon className="size-5" /></span>
                  <div className="min-w-0">
                    <h3 className="text-lg font-semibold">{service.name}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{service.summary}</p>
                  </div>
                </div>
                <ul className="mt-5 flex-1 space-y-2 text-sm">
                  {service.includes.map((item) => <li key={item} className="flex gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />{item}</li>)}
                </ul>
                <div className="mt-5 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-xs text-muted-foreground">{service.availability}</span>
                  <Button asChild size="sm"><Link to="/contact" search={{ service: service.id }}>Request this service <ArrowRight className="ml-2 size-4" /></Link></Button>
                </div>
              </article>
            );
          })}
        </div>
        {visibleServices.length === 0 && <p className="mt-8 rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No services match that search. Try another term or category.</p>}

        <div className="mt-10 grid gap-4 rounded-2xl border border-border bg-muted/30 p-6 sm:grid-cols-3">
          <div><p className="font-semibold">1. Enquire</p><p className="mt-1 text-sm text-muted-foreground">Tell us about your goals and requirements.</p></div>
          <div><p className="font-semibold">2. Agree the scope</p><p className="mt-1 text-sm text-muted-foreground">We review deliverables, timeline and pricing with you.</p></div>
          <div><p className="font-semibold">3. Confirm securely</p><p className="mt-1 text-sm text-muted-foreground">Payment is requested only after the scope and terms are agreed.</p></div>
        </div>
        <p className="mt-5 text-xs text-muted-foreground">Availability and delivery dates are confirmed individually. This catalogue does not imply automatic checkout, third-party seller onboarding or guaranteed business results.</p>
      </section>
    </>
  );
}
