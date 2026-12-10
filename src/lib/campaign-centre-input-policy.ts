export const CAMPAIGN_CHANNELS = [
  "Facebook",
  "Instagram",
  "TikTok",
  "LinkedIn",
  "X",
  "YouTube",
  "WhatsApp Business",
  "Email",
  "Google Ads",
] as const;

export type CampaignDraftInput = {
  business: string;
  offer: string;
  audience: string;
  market: string;
  language: string;
  tone: string;
  channels: string[];
  details: string;
};

const hiddenControls = /[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/u;

export function validateCampaignDraftInput(input: CampaignDraftInput): string[] {
  const errors: string[] = [];
  const fields: [keyof CampaignDraftInput, string, number, number][] = [
    ["business", input.business, 2, 120],
    ["offer", input.offer, 3, 500],
    ["audience", input.audience, 2, 300],
    ["market", input.market, 2, 120],
    ["language", input.language, 2, 40],
    ["tone", input.tone, 2, 80],
    ["details", input.details, 0, 1500],
  ];
  for (const [key, value, min, max] of fields) {
    const normalized = value.normalize("NFC").trim();
    if (normalized.length < min || normalized.length > max || hiddenControls.test(normalized)) {
      errors.push(key);
    }
  }
  if (input.channels.length < 1 || input.channels.length > CAMPAIGN_CHANNELS.length) {
    errors.push("channels");
  } else if (
    new Set(input.channels).size !== input.channels.length ||
    input.channels.some((channel) => !CAMPAIGN_CHANNELS.includes(channel as (typeof CAMPAIGN_CHANNELS)[number]))
  ) {
    errors.push("channels");
  }
  return errors;
}

export function buildCampaignBrief(input: CampaignDraftInput): string {
  const errors = validateCampaignDraftInput(input);
  if (errors.length) throw new Error("Invalid campaign brief");
  return [
    `Business: ${input.business.normalize("NFC").trim()}`,
    `Offer: ${input.offer.normalize("NFC").trim()}`,
    `Target audience: ${input.audience.normalize("NFC").trim()}`,
    `Target market: ${input.market.normalize("NFC").trim()}`,
    `Preferred channels: ${input.channels.join(", ")}`,
    `Additional verified details: ${input.details.normalize("NFC").trim()}`,
    "Create 3 short ad variations, channel-specific posts, one call to action, suitable hashtags, and a simple posting sequence. Never invent prices, discounts, guarantees, testimonials, contact details or performance claims. Mark missing facts as placeholders.",
  ].join("\n").slice(0, 3000);
}
