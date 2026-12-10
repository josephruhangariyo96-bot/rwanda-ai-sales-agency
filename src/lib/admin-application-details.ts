export type ApplicationField =
  | "categories"
  | "website"
  | "prices"
  | "fulfilment"
  | "support"
  | "role"
  | "skills"
  | "experience"
  | "availability"
  | "portfolio";

const labels: Record<ApplicationField, string[]> = {
  categories: ["Product or service categories", "Catégories de produits ou services", "Ibyiciro by'ibicuruzwa cyangwa serivisi"],
  website: ["Public website or catalogue (optional)", "Site web ou catalogue public (facultatif)", "Urubuga cyangwa catalogue rusange (si ngombwa)"],
  prices: ["Indicative prices (optional)", "Prix indicatifs (facultatif)", "Ibiciro uteganya (si ngombwa)"],
  fulfilment: ["Delivery or fulfilment method", "Mode de livraison ou d'exécution", "Uko uzageza ibicuruzwa kuri ba-kiriya"],
  support: ["Customer support contact (optional)", "Contact d'assistance client (facultatif)", "Uko abakiriya bazabona ubufasha (si ngombwa)"],
  role: ["Preferred role", "Poste souhaité", "Akazi wifuza"],
  skills: ["Key skills", "Compétences principales", "Ubumenyi n'ubushobozi ufite"],
  experience: ["Relevant experience", "Expérience professionnelle", "Uburambe mu kazi"],
  availability: ["Availability", "Disponibilité", "Igihe ushobora gutangira"],
  portfolio: ["Portfolio or LinkedIn (optional)", "Portfolio ou LinkedIn (facultatif)", "Portfolio cyangwa LinkedIn (si ngombwa)"],
};

export type ParsedApplication = {
  fields: Partial<Record<ApplicationField, string>>;
  message: string;
};

export function parseApplicationMessage(message: string): ParsedApplication {
  const fields: Partial<Record<ApplicationField, string>> = {};
  const consumed = new Set<number>();
  const lines = message.split(/\r?\n/);
  lines.forEach((line, index) => {
    const separator = line.indexOf(":");
    if (separator < 0) return;
    const label = line.slice(0, separator).trim();
    const value = line.slice(separator + 1).trim();
    if (!value) return;
    for (const [key, variants] of Object.entries(labels) as [ApplicationField, string[]][]) {
      if (variants.includes(label)) {
        fields[key] = value;
        consumed.add(index);
        break;
      }
    }
  });
  const remaining = lines.filter((line, index) => !consumed.has(index));
  while (remaining.length && !remaining[0].trim()) remaining.shift();
  while (remaining.length && !remaining[remaining.length - 1].trim()) remaining.pop();
  return { fields, message: remaining.join("\n").trim() };
}

export function getApplicationFieldLabel(field: ApplicationField): string {
  const english: Record<ApplicationField, string> = {
    categories: "Product or service categories",
    website: "Public website or catalogue",
    prices: "Indicative prices",
    fulfilment: "Delivery or fulfilment",
    support: "Customer support contact",
    role: "Preferred role",
    skills: "Key skills",
    experience: "Relevant experience",
    availability: "Availability",
    portfolio: "Portfolio or LinkedIn",
  };
  return english[field];
}
