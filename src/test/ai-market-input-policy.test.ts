import {
  validateMarketplaceEnquiry,
  validateProductDraft,
  validateSellerApplication,
} from "@/lib/ai-market-input-policy";

const validSeller = {
  storeName: "Kigali Digital",
  storeSlug: "kigali-digital",
  description: "Digital products and practical business services.",
  contactEmail: "hello@example.com",
  countryCode: "RW",
};

const validProduct = {
  title: "Business website package",
  description: "A responsive website package for a small business.",
  category: "Web services",
  price: 250,
  currency: "USD",
};

const validEnquiry = {
  productId: "product-123",
  buyerName: "Alex Buyer",
  buyerEmail: "alex@example.com",
  message: "Please send me the scope and delivery timeline.",
};

describe("AI Market seller input policy", () => {
  it("strips caller-controlled identity and review fields", () => {
    const result = validateSellerApplication({
      ...validSeller,
      userId: "forged-user",
      status: "approved",
      reviewedBy: "forged-admin",
    });

    expect(result).toEqual({ valid: true, value: validSeller });
  });

  it("rejects invalid seller fields", () => {
    const invalidSlug = validateSellerApplication({
      ...validSeller,
      storeSlug: "../admin",
    });
    const invalidEmail = validateSellerApplication({
      ...validSeller,
      contactEmail: "not-an-email",
    });
    const invalidCountry = validateSellerApplication({
      ...validSeller,
      countryCode: "R1",
    });

    expect(invalidSlug).toEqual({ valid: false, reason: "invalid_slug" });
    expect(invalidEmail).toEqual({ valid: false, reason: "invalid_email" });
    expect(invalidCountry).toEqual({ valid: false, reason: "invalid_country" });
  });

  it("normalizes Unicode and surrounding whitespace", () => {
    const result = validateSellerApplication({
      ...validSeller,
      storeName: "  Cafe\u0301 Digital  ",
      description: "  Digital products and practical business services.  ",
    });

    expect(result).toEqual({
      valid: true,
      value: {
        ...validSeller,
        storeName: "Café Digital",
      },
    });
  });

  it("rejects hidden and bidirectional control characters", () => {
    const hiddenControl = validateSellerApplication({
      ...validSeller,
      description: "Valid description\u0000 hidden",
    });
    const bidiControl = validateSellerApplication({
      ...validSeller,
      storeName: "Kigali\u202E Digital",
    });

    expect(hiddenControl).toEqual({
      valid: false,
      reason: "invalid_description",
    });
    expect(bidiControl).toEqual({
      valid: false,
      reason: "invalid_store_name",
    });
  });
});

describe("AI Market product input policy", () => {
  it("strips caller-controlled ownership and moderation fields", () => {
    const result = validateProductDraft({
      ...validProduct,
      sellerId: "another-seller",
      status: "active",
      moderatedBy: "forged-admin",
    });

    expect(result).toEqual({ valid: true, value: validProduct });
  });

  it("rejects oversized product fields", () => {
    const title = validateProductDraft({
      ...validProduct,
      title: "x".repeat(121),
    });
    const description = validateProductDraft({
      ...validProduct,
      description: "x".repeat(5001),
    });

    expect(title).toEqual({ valid: false, reason: "invalid_title" });
    expect(description).toEqual({
      valid: false,
      reason: "invalid_description",
    });
  });

  it("rejects invalid prices and currencies", () => {
    const negativePrice = validateProductDraft({
      ...validProduct,
      price: -1,
    });
    const infinitePrice = validateProductDraft({
      ...validProduct,
      price: Number.POSITIVE_INFINITY,
    });
    const unsupportedCurrency = validateProductDraft({
      ...validProduct,
      currency: "USDT",
    });

    expect(negativePrice).toEqual({ valid: false, reason: "invalid_price" });
    expect(infinitePrice).toEqual({ valid: false, reason: "invalid_price" });
    expect(unsupportedCurrency).toEqual({
      valid: false,
      reason: "invalid_currency",
    });
  });
});

describe("AI Market enquiry input policy", () => {
  it("strips caller-controlled seller and buyer identity", () => {
    const result = validateMarketplaceEnquiry({
      ...validEnquiry,
      sellerId: "forged-seller",
      buyerUserId: "forged-user",
      status: "accepted",
    });

    expect(result).toEqual({ valid: true, value: validEnquiry });
  });

  it("accepts optional phone numbers with 7 to 15 digits", () => {
    const validPhone = validateMarketplaceEnquiry({
      ...validEnquiry,
      buyerPhone: "+250 700 000 000",
    });
    const shortPhone = validateMarketplaceEnquiry({
      ...validEnquiry,
      buyerPhone: "123456",
    });
    const longPhone = validateMarketplaceEnquiry({
      ...validEnquiry,
      buyerPhone: "+1234567890123456",
    });

    expect(validPhone).toEqual({
      valid: true,
      value: { ...validEnquiry, buyerPhone: "+250 700 000 000" },
    });
    expect(shortPhone).toEqual({ valid: false, reason: "invalid_phone" });
    expect(longPhone).toEqual({ valid: false, reason: "invalid_phone" });
  });
});
