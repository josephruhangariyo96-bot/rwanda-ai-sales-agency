import { Link } from "@tanstack/react-router";
import {
  BriefcaseBusiness,
  Clapperboard,
  Coins,
  Compass,
  Cpu,
  Globe2,
  ShoppingBag,
  Video,
} from "lucide-react";

const modules = [
  {
    title: "AI Market",
    description:
      "Agency service catalogue and seller enquiries. Multi-vendor checkout remains gated.",
    to: "/ai-market",
    icon: ShoppingBag,
  },
  {
    title: "AI Africa Business Hub",
    description: "Business enquiries, marketing services and merchant support.",
    to: "/business-hub",
    icon: Globe2,
  },
  {
    title: "AI World Studio",
    description: "Explore the studio offering and creative production workflows.",
    to: "/ai-world-studio",
    icon: Clapperboard,
  },
  {
    title: "Studio workspace",
    description: "Open the current content and studio workspace.",
    to: "/studio",
    icon: Video,
  },
  {
    title: "Crypto Harvest Hub",
    description:
      "Review the crypto hub; observed telemetry is not verified reward income.",
    to: "/crypto-harvest-hub",
    icon: Coins,
  },
  {
    title: "Jobs & Careers",
    description: "Open recruitment information and candidate enquiry flow.",
    to: "/jobs-careers",
    icon: BriefcaseBusiness,
  },
  {
    title: "Agency services",
    description: "Review the core agency service catalogue.",
    to: "/services",
    icon: Cpu,
  },
  {
    title: "Payments",
    description:
      "Open the shared payment request flow. Settlement remains manually verified.",
    to: "/pay",
    icon: Compass,
  },
] as const;

export function AdminPlatformModules() {
  return (
    <section className="mb-8 space-y-4">
      <div>
        <h2 className="text-xl font-semibold">Platform modules</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          One Rwanda AI Sales Agency platform. Open each existing module from this secure
          admin workspace; features that require marketplace settlement or external
          providers remain unavailable until their safety checks are complete.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {modules.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              className="group rounded-xl border bg-card p-4 transition-colors hover:border-primary/50 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-primary/10 p-2 text-primary">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <h3 className="font-semibold group-hover:text-primary">{item.title}</h3>
              </div>
              <p className="mt-3 text-sm leading-5 text-muted-foreground">
                {item.description}
              </p>
              <span className="mt-4 inline-flex items-center text-xs font-medium text-primary">
                Open module <span className="ml-1" aria-hidden="true">→</span>
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
