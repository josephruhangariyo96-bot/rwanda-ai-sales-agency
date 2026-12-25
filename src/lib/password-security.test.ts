import { describe, expect, it, vi } from "vitest";
import { isPasswordCompromised } from "./password-security";

const HASH = "ABCDE" + "F".repeat(35);
const UNAVAILABLE = [
  "Password security check is temporarily unavailable.",
  "Please try again.",
].join(" ");

function response(ok: boolean, body = ""): Response {
  return {
    ok,
    text: async () => body,
  } as Response;
}

describe("isPasswordCompromised", () => {
  it("sends only the five-character hash prefix", async () => {
    const body = [`${HASH.slice(5)}:2`, ""].join("\n");
    const fetcher = vi.fn(async () => response(true, body));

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
    expect(String(fetcher.mock.calls[0]?.[0])).not.toContain(
      "never-send-this-password",
    );
  });

  it("aborts a request when the timeout expires", async () => {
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
    ).rejects.toThrow(UNAVAILABLE);
  });

  it("fails closed when the service returns an error", async () => {
    const fetcher = vi.fn(async () => response(false));

    await expect(
      isPasswordCompromised("password", {
        fetcher,
        sha1: async () => HASH,
      }),
    ).rejects.toThrow(UNAVAILABLE);
  });
});
