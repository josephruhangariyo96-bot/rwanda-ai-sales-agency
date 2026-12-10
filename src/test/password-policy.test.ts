import { describe, expect, it } from "vitest";
import { getPasswordStrengthError } from "@/lib/password-policy";

describe("getPasswordStrengthError", () => {
  it("requires at least 14 characters", () => {
    expect(getPasswordStrengthError("Aa1!short-pass")).toContain("at least 14 characters");
  });

  it("accepts a 14-character password with all required character classes", () => {
    expect(getPasswordStrengthError("StrongPass14!x")).toBeNull();
  });

  it("requires lowercase, uppercase, digits and symbols", () => {
    expect(getPasswordStrengthError("ABCDEFGHIJKLMN1!")).toContain("lowercase");
    expect(getPasswordStrengthError("abcdefghijklmn1!")).toContain("uppercase");
    expect(getPasswordStrengthError("Abcdefghijklmn!")).toContain("number");
    expect(getPasswordStrengthError("Abcdefghijklmn1")).toContain("special character");
  });
});
