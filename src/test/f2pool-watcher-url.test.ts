import { describe, expect, it } from "vitest";
import { normalizeF2PoolReadOnlyWatcherUrl } from "@/lib/f2pool-watcher-url";

describe("normalizeF2PoolReadOnlyWatcherUrl", () => {
  it("accepts an HTTPS F2Pool read-only watcher link", () => {
    expect(
      normalizeF2PoolReadOnlyWatcherUrl(
        "https://www.f2pool.com/mining-user-bitcoin/ReadOnlyKey123",
      ),
    ).toBe("https://www.f2pool.com/mining-user-bitcoin/ReadOnlyKey123");
  });

  it("rejects non-HTTPS links and lookalike domains", () => {
    expect(
      normalizeF2PoolReadOnlyWatcherUrl(
        "http://www.f2pool.com/mining-user-bitcoin/ReadOnlyKey123",
      ),
    ).toBeNull();
    expect(
      normalizeF2PoolReadOnlyWatcherUrl(
        "https://f2pool.com.attacker.example/mining-user-bitcoin/ReadOnlyKey123",
      ),
    ).toBeNull();
  });

  it("rejects non-watcher paths, credentials, ports and URL delimiters", () => {
    expect(normalizeF2PoolReadOnlyWatcherUrl("https://www.f2pool.com/account")).toBeNull();
    expect(
      normalizeF2PoolReadOnlyWatcherUrl(
        "https://user:password@www.f2pool.com/mining-user-bitcoin/ReadOnlyKey123",
      ),
    ).toBeNull();
    expect(
      normalizeF2PoolReadOnlyWatcherUrl(
        "https://www.f2pool.com:8443/mining-user-bitcoin/ReadOnlyKey123",
      ),
    ).toBeNull();
    expect(
      normalizeF2PoolReadOnlyWatcherUrl(
        "https://www.f2pool.com/mining-user-bitcoin/ReadOnlyKey123?token=secret",
      ),
    ).toBeNull();
    expect(
      normalizeF2PoolReadOnlyWatcherUrl(
        "https://www.f2pool.com/mining-user-bitcoin/ReadOnlyKey123?",
      ),
    ).toBeNull();
    expect(
      normalizeF2PoolReadOnlyWatcherUrl(
        "https://www.f2pool.com/mining-user-bitcoin/ReadOnlyKey123#",
      ),
    ).toBeNull();
  });
});
