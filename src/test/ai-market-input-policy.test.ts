import {
  validateMarketplaceEnquiry,
  validateProductDraft,
  validateSellerApplication,
} from "@/lib/ai-market-input-policy";

describe("AI Market seller application input policy", () => {
  const valid = {
    storeName: "Kigali Digital",
    storeSlug: "kigali-digital",
    description: "Digital products and practical business services.",
    contactEmail: "hello@example.com",
    countryCode: "RW",
  };

  it("strips caller-controlled identity and review fields", () => {
    expect(
      validateSellerApplication({
        ...valid,
        userId: "forged-user",
        status: "approved",
        reviewedBy: "forged-admin",
      }),
    ).toEqual({ valid: true, value: valid });
  });

  it("rejects malformed seller slugs, email and country codes", () => {
    expect(validateSellerApplication({ ...valid, storeSlug: "../admin" })).toEqual({
      valid: false,
      reason: "invalid_slug",
    });
    expect(validateSellerApplication({ ...valid, contactEmail: "not-an-email" })).toEqual({
      valid: false,
      reason: "invalid_email",
    });
    expect(validateSellerApplication({ ...valid, countryCode: "R1" })).toEqual({
      valid: false,
      reason: "invalid_country",
    });
  });

  it("rejects non-object payloads and out-of-range public fields", () => {
    expect(validateSellerApplication([])).toEqual({
      valid: false,
      reason: "invalid_payload",
    });
    expect(validateSellerApplication({ ...valid, storeName: "x" })).toEqual({
      valid: false,
      reason: "invalid_store_name",
    });
    expect(validateSellerApplication({ ...valid, description: "short" })).toEqual({
      valid: false,
      reason: "invalid_description",
    });
  });
});

describe("AI Market product draft input policy", () => {
  const valid = {
    title: "Business website package",
    description: "A responsive website package for a small business.",
    category: "Web services",
    price: 250,
    currency: "USD" as const,
  };

  it("accepts a valid listing draft but never returns ownership or moderation fields", () => {
    expect(
      validateProductDraft({
        ...valid,
        sellerId: "another-seller",
        status: "active",
        moderatedBy: "forged-admin",
      }),
    ).toEqual({ valid: true, value: valid });
  });

  it("rejects negative, infinite and non-numeric prices", () => {
    for (const price of [-1, Number.POSITIVE_INFINITY, "250"]) {
      expect(validateProductDraft({ ...valid, price })).toEqual({
        valid: false,
        reason: "invalid_price",
      });
    }
  });

  it("rejects unsupported currencies and non-object payloads", () => {
    expect(validateProductDraft({ ...valid, currency: "USDT" })).toEqual({
      valid: false,
      reason: "invalid_currency",
    });
    expect(validateProductDraft("not-an-object")).toEqual({
      valid: false,
      reason: "invalid_payload",
    });
  });
});

describe("AI Market enquiry input policy", () => {
  const valid = {
    productId: "product-123",
    buyerName: "Alex Buyer",
    buyerEmail: "alex@example.com",
    buyerPhone: "+250700000000",
    message: "Please send me the scope and delivery timeline.",
  };

  it("accepts enquiry content while stripping a forged seller and buyer identity", () => {
    expect(
      validateMarketplaceEnquiry({
        ...valid,
        sellerId: "forged-seller",
        buyerUserId: "forged-user",
        status: "accepted",
      }),
    ).toEqual({ valid: true, value: valid });
  });

  it("accepts an enquiry without an optional phone number", () => {
    const withoutPhone = {
      productId: valid.productId,
      buyerName: valid.buyerName,
      buyerEmail: valid.buyerEmail,
      message: valid.message,
    };
    expect(validateMarketplaceEnquiry(withoutPhone)).toEqual({
      valid: true,
      value: withoutPhone,
    });
  });

  it("rejects invalid contact data and oversized messages", () => {
    expect(validateMarketplaceEnquiry({ ...valid, buyerEmail: "bad" })).toEqual({
      valid: false,
      reason: "invalid_email",
    });
    expect(validateMarketplaceEnquiry({ ...valid, buyerPhone: "x" })).toEqual({
      valid: false,
      reason: "invalid_phone",
    });
    expect(validateMarketplaceEnquiry({ ...valid, buyerPhone: "not-a-phone" })).toEqual({
      valid: false,
      reason: "invalid_phone",
    });
    expect(validateMarketplaceEnquiry({ ...valid, buyerPhone: "+250 700 000 000" })).toEqual({
      valid: true,
      value: { ...valid, buyerPhone: "+250 700 000 000" },
    });
    expect(validateMarketplaceEnquiry({ ...valid, message: "x".repeat(3001) })).toEqual({
      valid: false,
      reason: "invalid_message",
    });
  });

  it("does not throw for non-object input", () => {
    expect(validateMarketplaceEnquiry(null)).toEqual({
      valid: false,
      reason: "invalid_payload",
    });
  });
});

describe("AI Market validation boundary cases", () => {
  it("normalizes surrounding whitespace before returning seller fields", () => {
    expect(
      validateSellerApplication({
        storeName: "  Kigali Digital  ",
        storeSlug: "kigali-digital",
        description: "  Digital products and practical business services.  ",
        contactEmail: "  hello@example.com  ",
        countryCode: "RW",
        ownerUserId: "forged-owner",
      }),
    ).toEqual({
      valid: true,
      value: {
        storeName: "Kigali Digital",
        storeSlug: "kigali-digital",
        description: "Digital products and practical business services.",
        contactEmail: "hello@example.com",
        countryCode: "RW",
      },
    });
  });

  it("enforces product title, category, description and maximum price bounds", () => {
    const valid = {
      title: "Business website package",
      description: "A responsive website package for a small business.",
      category: "Web services",
      price: 250,
      currency: "USD",
    };

    expect(validateProductDraft({ ...valid, title: "x".repeat(121) })).toEqual({
      valid: false,
      reason: "invalid_title",
    });
    expect(validateProductDraft({ ...valid, category: "x".repeat(61) })).toEqual({
      valid: false,
      reason: "invalid_category",
    });
    expect(
      validateProductDraft({ ...valid, description: "x".repeat(5001) }),
    ).toEqual({ valid: false, reason: "invalid_description" });
    expect(
      validateProductDraft({ ...valid, price: 1_000_000_000_001 }),
    ).toEqual({ valid: false, reason: "invalid_price" });
  });

  it("accepts only phone numbers with 7 to 15 digits when supplied", () => {
    const valid = {
      productId: "product-123",
      buyerName: "Alex Buyer",
      buyerEmail: "alex@example.com",
      message: "Please send me the scope and delivery timeline.",
    };

    for (const buyerPhone of ["123456", "+1234567890123456"]) {
      expect(
        validateMarketplaceEnquiry({ ...valid, buyerPhone }),
      ).toEqual({ valid: false, reason: "invalid_phone" });
    }

    for (const buyerPhone of ["1234567", "+123456789012345"]) {
      expect(
        validateMarketplaceEnquiry({ ...valid, buyerPhone }),
      ).toEqual({ valid: true, value: { ...valid, buyerPhone } });
    }
  });
});

describe("AI Market text normalization policy", () => {
  const valid = {
    storeName: "Kigali Digital",
    storeSlug: "kigali-digital",
    description: "Digital products and practical business services.",
    contactEmail: "hello@example.com",
    countryCode: "RW",
  };

  it("normalizes Unicode text to NFC before returning accepted fields", () => {
    expect(
      validateSellerApplication({
        ...valid,
        storeName: "Cafe\u0301 Digital",
      }),
    ).toEqual({
      valid: true,
      value: { ...valid, storeName: "Café Digital" },
    });
  });

  it("rejects hidden control characters in public text fields", () => {
    expect(
      validateSellerApplication({
        ...valid,
        description: "Valid description\u0000 hidden",
      }),
    ).toEqual({ valid: false, reason: "invalid_description" });
  });
  
  it("rejects bidirectional override controls in public text fields", () => {
    expect(
      validateSellerApplication({
        ...valid,
        storeName: "Kigali\\u202E Digital",
      }),
    ).toEqual({ valid: false, reason: "invalid_store_name" });
  });
});
