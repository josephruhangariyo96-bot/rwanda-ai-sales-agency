import { isPasswordCompromised } from "@/lib/password-security";

describe("Pwned Passwords screening", () => {
  it("matches a compromised hash suffix while sending only the five-character prefix", async () => {
    const hash = "5BAA6" + "A".repeat(35);
    const suffix = hash.slice(5);
    const fetcher = vi.fn().mockResolvedValue(
      new Response(
        `${suffix}:4\n${"F".repeat(35)}:0`,
        { status: 200 },
      ),
    );

    await expect(
      isPasswordCompromised("candidate", { sha1: async () => hash, fetcher }),
    ).resolves.toBe(true);

    expect(fetcher).toHaveBeenCalledWith(
      "https://api.pwnedpasswords.com/range/5BAA6",
      expect.objectContaining({
        headers: { "Add-Padding": "true" },
        credentials: "omit",
        cache: "no-store",
      }),
    );
  });

  it("does not treat padded zero-count entries as compromised", async () => {
    const hash = "5BAA6" + "A".repeat(35);
    const fetcher = vi.fn().mockResolvedValue(
      new Response(`${"A".repeat(35)}:0`, { status: 200 }),
    );

    await expect(
      isPasswordCompromised("candidate", { sha1: async () => hash, fetcher }),
    ).resolves.toBe(false);
  });

  it("fails closed when the range service is unavailable", async () => {
    const hash = "5BAA6" + "A".repeat(35);
    const fetcher = vi.fn().mockResolvedValue(new Response("unavailable", { status: 503 }));

    await expect(
      isPasswordCompromised("candidate", { sha1: async () => hash, fetcher }),
    ).rejects.toThrow("temporarily unavailable");
  });

  it("rejects an invalid hash result before making a request", async () => {
    const fetcher = vi.fn();

    await expect(
      isPasswordCompromised("candidate", { sha1: async () => "not-a-hash", fetcher }),
    ).rejects.toThrow("could not be completed");
    expect(fetcher).not.toHaveBeenCalled();
  });
});
