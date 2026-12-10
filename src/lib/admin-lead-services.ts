const knownServiceLabels: Record<string, string> = {
  marketing: "AI Africa Business Hub",
  "seller-onboarding": "AI Market seller applications",
  "jobs-careers": "Jobs & Careers applications",
};

export function getLeadServiceLabel(service: string): string {
  const known = knownServiceLabels[service];
  if (known) return known;
  return service
    .replace(/[-_]+/g, " ")
    .split(" ")
    .filter(Boolean)
    .map((word) =>
      word.toLowerCase() === "ai" ? "AI" : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(" ");
}

export function getLeadServiceOptions(services: Array<string | null | undefined>): string[] {
  return [
    ...new Set(services.filter((service): service is string => Boolean(service?.trim()))),
  ].sort((a, b) => a.localeCompare(b));
}
