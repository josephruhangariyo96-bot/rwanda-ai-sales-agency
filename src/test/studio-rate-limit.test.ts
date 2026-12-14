import { describe, expect, it } from "vitest";
import { createUserWindowLimiter } from "@/lib/studio-rate-limit";

describe("AI Studio per-process rate limiter", () => {
  it("allows five calls per user and blocks the sixth within the window", () => {
    const limiter = createUserWindowLimiter({ limit: 5, windowMs: 60_000, maxUsers: 10 });
    for (let i = 0; i < 5; i += 1) expect(limiter.allow("user-a", i)).toBe(true);
    expect(limiter.allow("user-a", 5)).toBe(false);
  });

  it("expires calls outside the rolling window", () => {
    const limiter = createUserWindowLimiter({ limit: 1, windowMs: 60_000, maxUsers: 10 });
    expect(limiter.allow("user-a", 1_000)).toBe(true);
    expect(limiter.allow("user-a", 60_001)).toBe(true);
  });

  it("keeps users isolated", () => {
    const limiter = createUserWindowLimiter({ limit: 1, windowMs: 60_000, maxUsers: 10 });
    expect(limiter.allow("user-a", 1)).toBe(true);
    expect(limiter.allow("user-b", 1)).toBe(true);
    expect(limiter.allow("user-a", 2)).toBe(false);
  });

  it("fails closed when the bounded identity map is full", () => {
    const limiter = createUserWindowLimiter({ limit: 5, windowMs: 60_000, maxUsers: 1 });
    expect(limiter.allow("user-a", 1)).toBe(true);
    expect(limiter.allow("user-b", 2)).toBe(false);
    expect(limiter.allow("user-b", 60_002)).toBe(true);
  });
});
