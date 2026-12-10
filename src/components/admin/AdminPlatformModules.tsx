import { Link } from "@tanstack/react-router";
import {
  BriefcaseBusiness,
  Clapperboard,
  Coins,
  Compass,
  Megaphone,
  Cpu,
  Globe2,
  ShoppingBag,
  Video,
} from "lucide-react";

const modules = [
  {
    title: "AI Global Campaign Centre",
    description: "Prepare multilingual campaigns for Rwanda and worldwide audiences; publishing integrations remain approval-gated.",
    to: "/campaign-centre",
    icon: Megaphone,
  },
  {
    title: "AI Market",
    description: "Service catalogue; multi-vendor checkout remains gated.",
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
    description: "Creative production workflows and studio services.",
    to: "/ai-world-studio",
    icon: Clapperboard,
  },
  {
    title: "Studio workspace",
    description: "Open the content and studio workspace.",
    to: "/studio",
    icon: Video,
  },
  {
    title: "Crypto Harvest Hub",
    description: "Review telemetry; it is not verified reward income.",
    to: "/crypto-harvest-hub",
    icon: Coins,
  },
  {
    title: "Jobs & Careers",
    description: "Recruitment information and candidate enquiries.",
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
    description: "Shared payment requests; settlement is manually verified.",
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
          One Rwanda AI Sales Agency platform. Open modules from this secure admin workspace.
          Features needing settlement or external providers stay gated.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {modules.map((item) => {
          const Icon = item.icon;
          return (
            <Link key={item.to} to={item.to} className="group rounded-xl border bg-card p-4">
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-primary/10 p-2 text-primary">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <h3 className="font-semibold">{item.title}</h3>
              </div>
              <p className="mt-3 text-sm leading-5 text-muted-foreground">{item.description}</p>
              <span className="mt-4 inline-flex items-center text-xs font-medium text-primary">
                Open module
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
