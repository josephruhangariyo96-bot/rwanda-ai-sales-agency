export type ListingReviewStatus =
  | "draft"
  | "submitted"
  | "needs_changes"
  | "approved"
  | "rejected"
  | "suspended";

export type ListingReviewActor = "seller" | "admin";

const validReviewStatuses = new Set<ListingReviewStatus>([
  "draft",
  "submitted",
  "needs_changes",
  "approved",
  "rejected",
  "suspended",
]);

const transitions: Record<ListingReviewActor, Partial<Record<ListingReviewStatus, ListingReviewStatus[]>>> = {
  seller: {
    draft: ["submitted"],
    needs_changes: ["submitted"],
  },
  admin: {
    submitted: ["needs_changes", "approved", "rejected"],
    approved: ["suspended"],
    suspended: ["approved", "rejected"],
  },
};

export function canTransitionListingReview(
  actor: ListingReviewActor,
  current: ListingReviewStatus,
  next: ListingReviewStatus,
): boolean {
  if (actor !== "seller" && actor !== "admin") return false;
  if (!validReviewStatuses.has(current) || !validReviewStatuses.has(next)) return false;
  return transitions[actor][current]?.includes(next) ?? false;
}

export function isPubliclyVisibleListing(status: ListingReviewStatus): boolean {
  return status === "approved";
}

export type ListingDraftInput = {
  title: string;
  description: string;
  price: number;
  currency: string;
  category: string;
};

export function validateListingDraft(input: ListingDraftInput): string[] {
  const errors: string[] = [];
  if (typeof input !== "object" || input === null) return ["input"];

  const title = typeof input.title === "string" ? input.title.normalize("NFC").trim() : "";
  const description =
    typeof input.description === "string" ? input.description.normalize("NFC").trim() : "";
  const category = typeof input.category === "string" ? input.category.normalize("NFC").trim() : "";

  if (title.length < 3 || title.length > 120) errors.push("title");
  if (description.length < 20 || description.length > 5000) errors.push("description");
  if (typeof input.price !== "number" || !Number.isFinite(input.price) ||
      input.price < 0 || input.price > 1_000_000_000) errors.push("price");
  if (typeof input.currency !== "string" || !/^(USD|RWF|EUR|GBP)$/.test(input.currency)) {
    errors.push("currency");
  }
  if (category.length < 2 || category.length > 60) errors.push("category");

  const textFields = [title, description, category];
  if (textFields.some((value) =>
    /[\u0000-\u001F\u007F-\u009F\u061C\u200B\u200E\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/u.test(value),
  )) {
    errors.push("control_characters");
  }

  return errors;
}
