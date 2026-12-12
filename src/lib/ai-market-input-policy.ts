export type MarketplaceCurrency = "RWF" | "USD" | "EUR";

export interface SellerApplicationInput {
  storeName: string;
  storeSlug: string;
  description: string;
  contactEmail: string;
  countryCode: string;
}

export interface ProductDraftInput {
  title: string;
  description: string;
  category: string;
  price: number;
  currency: MarketplaceCurrency;
}

export interface EnquiryInput {
  productId: string;
  buyerName: string;
  buyerEmail: string;
  buyerPhone?: string;
  message: string;
}

export type Validation<T, R extends string> =
  { valid: true; value: T } | { valid: false; reason: R };

type SellerError =
  | "invalid_payload"
  | "invalid_store_name"
  | "invalid_slug"
  | "invalid_description"
  | "invalid_email"
  | "invalid_country";
type ProductError =
  | "invalid_payload"
  | "invalid_title"
  | "invalid_description"
  | "invalid_category"
  | "invalid_price"
  | "invalid_currency";
type EnquiryError =
  | "invalid_payload"
  | "invalid_product"
  | "invalid_buyer_name"
  | "invalid_email"
  | "invalid_phone"
  | "invalid_message";

const currencies = new Set<MarketplaceCurrency>(["RWF", "USD", "EUR"]);
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function recordOf(input: unknown): Record<string, unknown> | null {
  return typeof input === "object" && input !== null && !Array.isArray(input)
    ? (input as Record<string, unknown>)
    : null;
}

function boundedText(value: unknown, min: number, max: number): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.normalize("NFC").trim();
  // Block control and bidirectional override characters in public text fields.
  const containsUnsafeControl = Array.from(normalized).some((character) => {
    const codePoint = character.codePointAt(0) ?? 0;
    return (
      codePoint <= 0x08 ||
      (codePoint >= 0x0b && codePoint <= 0x0c) ||
      (codePoint >= 0x0e && codePoint <= 0x1f) ||
      codePoint === 0x7f ||
      (codePoint >= 0x202a && codePoint <= 0x202e) ||
      (codePoint >= 0x2066 && codePoint <= 0x2069)
    );
  });
  if (containsUnsafeControl) return null;
  return normalized.length >= min && normalized.length <= max ? normalized : null;
}

/** Identity, ownership and review metadata must be derived by a trusted server. */
export function validateSellerApplication(
  input: unknown,
): Validation<SellerApplicationInput, SellerError> {
  const candidate = recordOf(input);
  if (!candidate) return { valid: false, reason: "invalid_payload" };

  const storeName = boundedText(candidate.storeName, 2, 80);
  if (!storeName) return { valid: false, reason: "invalid_store_name" };

  const storeSlug = boundedText(candidate.storeSlug, 3, 48);
  if (!storeSlug || !slugPattern.test(storeSlug)) {
    return { valid: false, reason: "invalid_slug" };
  }

  const description = boundedText(candidate.description, 10, 1000);
  if (!description) return { valid: false, reason: "invalid_description" };

  const contactEmail = boundedText(candidate.contactEmail, 5, 254);
  if (!contactEmail || !emailPattern.test(contactEmail)) {
    return { valid: false, reason: "invalid_email" };
  }

  const countryCode = boundedText(candidate.countryCode, 2, 2);
  if (!countryCode || !/^[A-Z]{2}$/.test(countryCode)) {
    return { valid: false, reason: "invalid_country" };
  }

  return {
    valid: true,
    value: { storeName, storeSlug, description, contactEmail, countryCode },
  };
}

/** Seller ID, moderation, availability and publication state are never accepted. */
export function validateProductDraft(input: unknown): Validation<ProductDraftInput, ProductError> {
  const candidate = recordOf(input);
  if (!candidate) return { valid: false, reason: "invalid_payload" };

  const title = boundedText(candidate.title, 3, 120);
  if (!title) return { valid: false, reason: "invalid_title" };

  const description = boundedText(candidate.description, 10, 5000);
  if (!description) return { valid: false, reason: "invalid_description" };

  const category = boundedText(candidate.category, 2, 60);
  if (!category) return { valid: false, reason: "invalid_category" };

  if (
    typeof candidate.price !== "number" ||
    !Number.isFinite(candidate.price) ||
    candidate.price < 0 ||
    candidate.price > 1_000_000_000_000
  ) {
    return { valid: false, reason: "invalid_price" };
  }

  if (
    typeof candidate.currency !== "string" ||
    !currencies.has(candidate.currency as MarketplaceCurrency)
  ) {
    return { valid: false, reason: "invalid_currency" };
  }

  return {
    valid: true,
    value: {
      title,
      description,
      category,
      price: candidate.price,
      currency: candidate.currency as MarketplaceCurrency,
    },
  };
}

/** Seller ownership must be resolved from productId on the server. */
export function validateMarketplaceEnquiry(input: unknown): Validation<EnquiryInput, EnquiryError> {
  const candidate = recordOf(input);
  if (!candidate) return { valid: false, reason: "invalid_payload" };

  const productId = boundedText(candidate.productId, 1, 80);
  if (!productId) return { valid: false, reason: "invalid_product" };

  const buyerName = boundedText(candidate.buyerName, 2, 100);
  if (!buyerName) return { valid: false, reason: "invalid_buyer_name" };

  const buyerEmail = boundedText(candidate.buyerEmail, 5, 254);
  if (!buyerEmail || !emailPattern.test(buyerEmail)) {
    return { valid: false, reason: "invalid_email" };
  }

  let buyerPhone: string | undefined;
  if (
    candidate.buyerPhone !== undefined &&
    candidate.buyerPhone !== null &&
    candidate.buyerPhone !== ""
  ) {
    buyerPhone = boundedText(candidate.buyerPhone, 7, 30) ?? undefined;
    const phoneDigits = buyerPhone?.replace(/\D/g, "") ?? "";
    if (
      !buyerPhone ||
      !/^\+?[0-9][0-9\s().-]*$/.test(buyerPhone) ||
      phoneDigits.length < 7 ||
      phoneDigits.length > 15
    ) {
      return { valid: false, reason: "invalid_phone" };
    }
  }

  const message = boundedText(candidate.message, 10, 3000);
  if (!message) return { valid: false, reason: "invalid_message" };

  return {
    valid: true,
    value: {
      productId,
      buyerName,
      buyerEmail,
      ...(buyerPhone ? { buyerPhone } : {}),
      message,
    },
  };
}
