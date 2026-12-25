import { describe, expect, it, vi } from "vitest";
import { isPasswordCompromised } from "./password-security";

const HASH = "ABCDE" + "F".repeat(35);

describe("isPasswordCompromised", () => {
  it(
    "sends only the five-character hash prefix and detects a matching suffix",
    async () => {
      const fetcher = vi.fn(
        async (_input: RequestInfo | URL, _init?: RequestInit) =>
          ({
            ok: true,
            text: async () => `${HASH.slice(5)}:2\n`,
          }) as Response,
      );

      await expect(
        isPasswordCompromised("never-send-this-password", {
          fetcher,
          sha1: async () => HASH,
        }),
      ).resolves.toBe(true);

      expect(fetcher).toHaveBeenCalledOnce();
      expect(fetcher.mock.calls[0]?.[0]).toBe(
        "https://api.pwnedpasswords.com/range/ABCDE",
      );
      expect(fetcher.mock.calls[0]?.[1]).toMatchObject({
        method: "GET",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        cache: "no-store",
      });
      expect(fetcher.mock.calls[0]?.[1]?.signal).toBeInstanceOf(AbortSignal);
      expect(String(fetcher.mock.calls[0]?.[0])).not.toContain(
        "never-send-this-password",
      );
    },
  );

  it("aborts a request that exceeds the configured timeout", async () => {
    const fetcher = vi.fn(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener(
            "abort",
            () => reject(new DOMException("Aborted", "AbortError")),
            { once: true },
          );
        }),
    );

    await expect(
      isPasswordCompromised("password", {
        fetcher,
        sha1: async () => HASH,
        timeoutMs: 5,
      }),
    ).rejects.toThrow(
      "Password security check is temporarily unavailable. Please try again.",
    );
  });

  it(
    "fails closed when the password-check service returns an error",
    async () => {
      const fetcher = vi.fn(
        async (_input: RequestInfo | URL, _init?: RequestInit) =>
          ({ ok: false }) as Response,
      );

      await expect(
        isPasswordCompromised("password", {
          fetcher,
          sha1: async () => HASH,
        }),
      ).rejects.toThrow(
        "Password security check is temporarily unavailable. Please try again.",
      );
    },
  );
});
