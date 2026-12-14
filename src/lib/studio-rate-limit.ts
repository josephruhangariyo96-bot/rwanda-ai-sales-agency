/**
 * Best-effort per-process limiter for AI Studio.
 *
 * This bounds memory use but is NOT a durable/global quota: serverless instances
 * have independent memory. Replace with an atomic persistent limiter before
 * using this as a billing, credit, or abuse-prevention boundary.
 */
export type UserWindowLimiter = {
  allow(userId: string, now?: number): boolean;
};

export function createUserWindowLimiter(options: {
  limit: number;
  windowMs: number;
  maxUsers: number;
  sweepEvery?: number;
}): UserWindowLimiter {
  const { limit, windowMs, maxUsers, sweepEvery = 100 } = options;
  if (!Number.isInteger(limit) || limit < 1) throw new Error("limit must be a positive integer");
  if (!Number.isFinite(windowMs) || windowMs <= 0) throw new Error("windowMs must be positive");
  if (!Number.isInteger(maxUsers) || maxUsers < 1) {
    throw new Error("maxUsers must be a positive integer");
  }
  if (!Number.isInteger(sweepEvery) || sweepEvery < 1) {
    throw new Error("sweepEvery must be a positive integer");
  }

  const callsByUser = new Map<string, number[]>();
  let callsSinceSweep = 0;

  const sweep = (now: number) => {
    for (const [key, timestamps] of callsByUser) {
      const active = timestamps.filter((timestamp) => now - timestamp < windowMs);
      if (active.length === 0) callsByUser.delete(key);
      else callsByUser.set(key, active);
    }
  };

  return {
    allow(userId, now = Date.now()) {
      if (!userId) return false;
      callsSinceSweep += 1;
      if (callsSinceSweep >= sweepEvery) {
        sweep(now);
        callsSinceSweep = 0;
      }

      let timestamps = callsByUser.get(userId);
      if (!timestamps) {
        if (callsByUser.size >= maxUsers) sweep(now);
        // Fail closed for new identities while the bounded map is full.
        if (callsByUser.size >= maxUsers) return false;
        timestamps = [];
      } else {
        timestamps = timestamps.filter((timestamp) => now - timestamp < windowMs);
      }

      if (timestamps.length >= limit) {
        callsByUser.set(userId, timestamps);
        return false;
      }
      timestamps.push(now);
      callsByUser.set(userId, timestamps);
      return true;
    },
  };
}

// Shared best-effort guard across all Studio server functions in one process.
// This is not a durable/global quota and must not be used as a billing boundary.
export const studioRequestLimiter = createUserWindowLimiter({
  limit: 5,
  windowMs: 60_000,
  maxUsers: 10_000,
});
