import { describe, expect, it } from "vitest";
import { canAdminSet, canPayerSubmitProof, makeReference } from "@/lib/payments";
import { answerQuestion } from "@/lib/assistant";

describe("payment verification rules", () => {
  it("cannot verify a payment that has no submitted transaction", () => {
    expect(canAdminSet("awaiting_payment", "verified", false)).toBe(false);
    expect(canAdminSet("submitted", "verified", false)).toBe(false);
  });
  it("can verify only a submitted payment with a transaction ID", () => {
    expect(canAdminSet("submitted", "verified", true)).toBe(true);
  });
  it("stays unverified while awaiting payment even if a transaction ID appears", () => {
    expect(canAdminSet("awaiting_payment", "verified", true)).toBe(false);
    expect(canAdminSet("rejected", "verified", true)).toBe(false);
  });
  it("verified payments are final", () => {
    expect(canAdminSet("verified", "rejected", true)).toBe(false);
  });
  it("payer can submit proof only while awaiting or after rejection", () => {
    expect(canPayerSubmitProof("awaiting_payment")).toBe(true);
    expect(canPayerSubmitProof("verified")).toBe(false);
  });
  it("references have the RAS-XXXXXX shape", () => {
    expect(makeReference(new Uint8Array([1, 2, 3, 4, 5, 6]))).toMatch(/^RAS-[A-Z2-9]{6}$/);
  });
});

describe("FAQ assistant", () => {
  const prices = { starter: 25, professional: 50, monthly: 100 };
  it("quotes the indicative prices", () => {
    const a = answerQuestion("How much does it cost?", "en", prices);
    expect(a?.text).toContain("$25");
    expect(a?.text).toContain("$100/month");
  });
  it("never promises results", () => {
    expect(answerQuestion("Do you guarantee income?", "en", prices)?.id).toBe("guarantee");
  });
  it("returns null for unknown questions so the user is handed off", () => {
    expect(answerQuestion("zzzz qqqq", "en", prices)).toBeNull();
  });
});