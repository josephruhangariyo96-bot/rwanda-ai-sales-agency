import {
  cleanDeviceInput,
  validateChallengeSecret,
  validateDeviceCredential,
  validateDeviceId,
  validatePairingCode,
} from "@/lib/crypto-device.validation";

describe("crypto device input validation", () => {
  it("trims and accepts supported desktop names", () => {
    expect(cleanDeviceInput({ deviceName: "  Work PC  ", operatingSystem: "windows" })).toEqual({
      deviceName: "Work PC",
      operatingSystem: "windows",
    });
  });

  it("rejects blank, oversized, or unsupported device details", () => {
    expect(() => cleanDeviceInput({ deviceName: " ", operatingSystem: "windows" })).toThrow();
    expect(() => cleanDeviceInput({ deviceName: "x".repeat(81), operatingSystem: "linux" })).toThrow();
    expect(() => cleanDeviceInput({ deviceName: "PC", operatingSystem: "android" as "linux" })).toThrow();
  });

  it("accepts only eight-character Crockford-style pairing codes", () => {
    expect(validatePairingCode("23456789")).toBe("23456789");
    for (const value of ["12345678", "ABCDEFGI", "abc23456", "1234567", "123456789", ""]) {
      expect(() => validatePairingCode(value)).toThrow();
    }
  });

  it("rejects short or oversized challenge secrets and credentials", () => {
    expect(validateChallengeSecret("s".repeat(40))).toBe("s".repeat(40));
    expect(() => validateChallengeSecret("short")).toThrow();
    expect(() => validateChallengeSecret("s".repeat(101))).toThrow();
    expect(validateDeviceCredential("c".repeat(40))).toBe("c".repeat(40));
    expect(() => validateDeviceCredential("short")).toThrow();
    expect(() => validateDeviceCredential("c".repeat(101))).toThrow();
  });

  it("accepts a UUID and rejects malformed device identifiers", () => {
    const id = "123e4567-e89b-12d3-a456-426614174000";
    expect(validateDeviceId(id)).toBe(id);
    for (const value of ["not-a-uuid", "", "123e4567-e89b-12d3-a456"]) {
      expect(() => validateDeviceId(value)).toThrow();
    }
  });
});
