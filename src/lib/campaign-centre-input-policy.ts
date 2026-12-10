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

export const CAMPAIGN_LANGUAGES = ["English", "French", "Kinyarwanda"] as const;
export const CAMPAIGN_TONES = [
  "Friendly and persuasive",
  "Professional and informative",
  "Confident and concise",
  "Warm and community-focused",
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

function containsHiddenControls(value: string): boolean {
  return Array.from(value).some((character) => {
    const code = character.codePointAt(0) ?? 0;
    return (
      code <= 0x1f ||
      (code >= 0x7f && code <= 0x9f) ||
      code === 0x061c ||
      code === 0x200b ||
      code === 0x200e ||
      code === 0x200f ||
      (code >= 0x202a && code <= 0x202e) ||
      code === 0x2060 ||
      (code >= 0x2066 && code <= 0x2069) ||
      code === 0xfeff
    );
  });
}
const fieldLimits: Record<Exclude<keyof CampaignDraftInput, "channels">, [number, number]> = {
  business: [2, 120],
  offer: [3, 500],
  audience: [2, 300],
  market: [2, 120],
  language: [2, 40],
  tone: [2, 80],
  details: [0, 1500],
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeField(value: unknown, min: number, max: number): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.normalize("NFC").trim();
  return normalized.length < min || normalized.length > max || containsHiddenControls(normalized)
    ? null
    : normalized;
}

export function validateCampaignDraftInput(input: CampaignDraftInput): string[] {
  if (!isRecord(input)) return ["input"];
  const errors: string[] = [];
  for (const [key, [min, max]] of Object.entries(fieldLimits) as [
    Exclude<keyof CampaignDraftInput, "channels">,
    [number, number],
  ][]) {
    if (normalizeField(input[key], min, max) === null) errors.push(key);
  }

  if (!CAMPAIGN_LANGUAGES.includes(input.language as (typeof CAMPAIGN_LANGUAGES)[number])) {
    errors.push("language");
  }
  if (!CAMPAIGN_TONES.includes(input.tone as (typeof CAMPAIGN_TONES)[number])) {
    errors.push("tone");
  }

  const channels: unknown = input.channels;
  if (
    !Array.isArray(channels) ||
    channels.length < 1 ||
    channels.length > CAMPAIGN_CHANNELS.length
  ) {
    errors.push("channels");
  } else if (
    channels.some(
      (channel) =>
        typeof channel !== "string" ||
        !CAMPAIGN_CHANNELS.includes(channel as (typeof CAMPAIGN_CHANNELS)[number]),
    ) ||
    new Set(channels).size !== channels.length
  ) {
    errors.push("channels");
  }
  return [...new Set(errors)];
}

export function buildCampaignBrief(input: CampaignDraftInput): string {
  if (validateCampaignDraftInput(input).length) throw new Error("Invalid campaign brief");
  const business = normalizeField(input.business, ...fieldLimits.business)!;
  const offer = normalizeField(input.offer, ...fieldLimits.offer)!;
  const audience = normalizeField(input.audience, ...fieldLimits.audience)!;
  const market = normalizeField(input.market, ...fieldLimits.market)!;
  const language = normalizeField(input.language, ...fieldLimits.language)!;
  const tone = normalizeField(input.tone, ...fieldLimits.tone)!;
  const details = normalizeField(input.details, ...fieldLimits.details)!;

  return [
    `Business: ${business}`,
    `Offer: ${offer}`,
    `Target audience: ${audience}`,
    `Target market: ${market}`,
    `Campaign language: ${language}`,
    `Campaign tone: ${tone}`,
    `Preferred channels: ${input.channels.join(", ")}`,
    `Additional verified details: ${details}`,
    "Create 3 short ad variations, channel-specific posts, one call to action, suitable hashtags, and a simple posting sequence. Adapt to the selected market and language. Never invent prices, discounts, guarantees, testimonials, contact details or performance claims. Mark missing facts as placeholders.",
  ]
    .join("\n")
    .slice(0, 3000);
}
