import { describe, expect, it, vi } from "vitest";
import { checkConfiguredProviderHealth } from "./ai-provider";

describe("checkConfiguredProviderHealth", () => {
  it("reports missing providers without making network requests", async () => {
    const fetchImpl = vi.fn();
    const result = await checkConfiguredProviderHealth({}, fetchImpl);
    expect(result.map((item) => item.status)).toEqual([
      "not_configured",
      "not_configured",
      "not_configured",
    ]);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("checks each configured provider using read-only model endpoints", async () => {
    const fetchImpl = vi.fn(async () => new Response("{}", { status: 200 }));
    const result = await checkConfiguredProviderHealth(
      {
        geminiApiKey: "gemini-secret",
        openRouterApiKeys: ["router-secret"],
        aiGatewayApiKey: "gateway-secret",
      },
      fetchImpl,
    );
    expect(result.map((item) => item.status)).toEqual(["ready", "ready", "ready"]);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    expect(fetchImpl.mock.calls.map((call) => call[0])).toEqual([
      "https://generativelanguage.googleapis.com/v1beta/models",
      "https://openrouter.ai/api/v1/models",
      "https://ai-gateway.vercel.sh/v1/models",
    ]);
    expect(JSON.stringify(result)).not.toContain("secret");
  });

  it("distinguishes invalid credentials from temporary provider limits", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(new Response("denied", { status: 403 }))
      .mockResolvedValueOnce(new Response("busy", { status: 429 }));
    const result = await checkConfiguredProviderHealth(
      { geminiApiKey: "bad-key", openRouterApiKeys: ["router-key"] },
      fetchImpl,
    );
    expect(result[0]?.status).toBe("unauthorized");
    expect(result[1]?.status).toBe("rate_limited");
    expect(result[2]?.status).toBe("not_configured");
  });
});
