export type SellerApplicationField = "categories" | "website" | "prices" | "fulfilment" | "support";

const fieldLabels: Record<SellerApplicationField, string[]> = {
  categories: ["Product or service categories", "Catégories de produits ou services", "Ibyiciro by'ibicuruzwa cyangwa serivisi"],
  website: ["Public website or catalogue (optional)", "Site web ou catalogue public (facultatif)", "Urubuga cyangwa catalogue rusange (si ngombwa)"],
  prices: ["Indicative prices (optional)", "Prix indicatifs (facultatif)", "Ibiciro uteganya (si ngombwa)"],
  fulfilment: ["Delivery or fulfilment method", "Mode de livraison ou d'exécution", "Uko uzageza ibicuruzwa kuri ba-kiriya"],
  support: ["Customer support contact (optional)", "Contact d'assistance client (facultatif)", "Uko abakiriya bazabona ubufasha (si ngombwa)"],
};

export type ParsedSellerApplication = {
  fields: Partial<Record<SellerApplicationField, string>>;
  labels: Record<SellerApplicationField, string>;
  message: string;
};

export function parseSellerApplicationMessage(message: string): ParsedSellerApplication {
  const fields: Partial<Record<SellerApplicationField, string>> = {};
  const consumed = new Set<number>();
  const lines = message.split(/\r?\n/);

  lines.forEach((line, index) => {
    const separator = line.indexOf(":");
    if (separator < 0) return;
    const label = line.slice(0, separator).trim();
    const value = line.slice(separator + 1).trim();
    if (!value) return;
    for (const [key, variants] of Object.entries(fieldLabels) as [SellerApplicationField, string[]][]) {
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

  return {
    fields,
    labels: {
      categories: "Product or service categories",
      website: "Public website or catalogue",
      prices: "Indicative prices",
      fulfilment: "Delivery or fulfilment",
      support: "Customer support contact",
    },
    message: remaining.join("\n").trim(),
  };
}
