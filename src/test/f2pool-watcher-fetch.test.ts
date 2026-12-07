import { fetchF2PoolWatcherDocument } from "../lib/f2pool-watcher-fetch";

const watcherUrl = "https://www.f2pool.com/mining-user-btc/AbCd_123";

function htmlResponse(body = "<html><body>watcher</body></html>", status = 200) {
  return new Response(body, {
    status,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

describe("bounded F2Pool watcher fetch", () => {
  it("fetches only a validated watcher URL without following redirects", async () => {
    const fetchMock = vi.fn().mockResolvedValue(htmlResponse());
    const result = await fetchF2PoolWatcherDocument(watcherUrl, fetchMock);

    expect(result).toMatchObject({ ok: true });
    expect(fetchMock).toHaveBeenCalledWith(watcherUrl, expect.objectContaining({
      method: "GET",
      redirect: "manual",
      credentials: "omit",
      cache: "no-store",
    }));
  });

  it("rejects malformed or non-F2Pool URLs before network access", async () => {
    const fetchMock = vi.fn();
    const result = await fetchF2PoolWatcherDocument("https://evil.example/mining-user-btc/key", fetchMock);
    expect(result).toEqual({ ok: false, error: "invalid_watcher_url" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects redirects and non-HTML provider responses", async () => {
    const redirect = await fetchF2PoolWatcherDocument(
      watcherUrl,
      vi.fn().mockResolvedValue(new Response(null, { status: 302 })),
    );
    const json = await fetchF2PoolWatcherDocument(
      watcherUrl,
      vi.fn().mockResolvedValue(new Response("{}", {
        headers: { "content-type": "application/json" },
      })),
    );
    expect(redirect).toEqual({ ok: false, error: "provider_redirect_rejected" });
    expect(json).toEqual({ ok: false, error: "provider_content_type_invalid" });
  });

  it("rejects provider errors and oversized documents", async () => {
    const failed = await fetchF2PoolWatcherDocument(
      watcherUrl,
      vi.fn().mockResolvedValue(htmlResponse("unavailable", 503)),
    );
    const oversized = await fetchF2PoolWatcherDocument(
      watcherUrl,
      vi.fn().mockResolvedValue(htmlResponse("x".repeat(128 * 1024 + 1))),
    );
    expect(failed).toEqual({ ok: false, error: "provider_http_error" });
    expect(oversized).toEqual({ ok: false, error: "provider_response_too_large" });
  });

  it("does not expose upstream exception details or claim provider verification", async () => {
    const failed = await fetchF2PoolWatcherDocument(
      watcherUrl,
      vi.fn().mockRejectedValue(new Error("sensitive upstream details")),
    );
    expect(failed).toEqual({ ok: false, error: "provider_fetch_failed" });
    expect(JSON.stringify(failed)).not.toContain("sensitive upstream details");
    expect(Object.keys(failed)).toEqual(["ok", "error"]);
  });
});
