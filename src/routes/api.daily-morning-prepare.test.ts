import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  collectCandidates,
  deduplicate,
  normalize,
  parseGoogleNewsRss,
} from "./api.daily-morning-prepare";

type ItemFields = {
  title?: string;
  link?: string;
  pubDate?: string;
  source?: string;
};

const rss = (items: string) => `<?xml version="1.0"?><rss><channel>${items}</channel></rss>`;

const item = (fields: ItemFields = {}) =>
  [
    "<item>",
    `<title>${fields.title ?? "A Rwanda headline"}</title>`,
    `<link>${fields.link ?? "https://example.com/story"}</link>`,
    `<pubDate>${fields.pubDate ?? "Mon, 21 Dec 2026 10:00:00 GMT"}</pubDate>`,
    `<source>${fields.source ?? "Example News"}</source>`,
    "</item>",
  ].join("");

function response(body: string, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => JSON.parse(body),
    text: async () => body,
  } as Response;
}

describe("Daily Morning source parsing", () => {
  it("decodes CDATA and escaped XML entities", () => {
    const articles = parseGoogleNewsRss(rss(item({ title: "<![CDATA[ Rwanda &amp; Africa ]]>" })));

    expect(articles).toHaveLength(1);
    expect(articles[0].title).toBe("Rwanda & Africa");
  });

  it("keeps missing or invalid publication dates without throwing", () => {
    const articles = parseGoogleNewsRss(
      rss(
        item({ pubDate: "" }) +
          item({
            link: "https://example.com/invalid-date",
            pubDate: "not-a-date",
          }),
      ),
    );

    expect(articles).toHaveLength(2);
    expect(articles.every((article) => article.seenAt === null)).toBe(true);
  });

  it("rejects missing titles, URLs, malformed URLs and non-HTTPS URLs", () => {
    const missingTitle = item().replace("<title>A Rwanda headline</title>", "");
    const missingUrl = item().replace("<link>https://example.com/story</link>", "");
    const articles = parseGoogleNewsRss(
      rss(
        item({ title: "" }) +
          item({ link: "" }) +
          missingTitle +
          missingUrl +
          item({ link: "not a URL" }) +
          item({ link: "http://example.com/insecure" }),
      ),
    );

    expect(articles).toHaveLength(0);
    expect(normalize({ title: "ok", url: "https://user:pass@example.com" })).toBeNull();
  });

  it("removes duplicate canonical URLs", () => {
    const articles = parseGoogleNewsRss(rss(item() + item({ title: "Duplicate title" })));

    expect(articles).toHaveLength(1);
    expect(deduplicate([{ url: "https://a.test" }, { url: "https://a.test" }])).toHaveLength(1);
  });
});

describe("Daily Morning source fallback", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("uses RSS when GDELT returns no valid candidates", async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock
      .mockResolvedValueOnce(response(JSON.stringify({ articles: [] })))
      .mockResolvedValueOnce(response(rss(item())));

    const articles = await collectCandidates();

    expect(articles).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[1][0])).toContain("news.google.com");
  });

  it("uses RSS when GDELT times out", async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock
      .mockRejectedValueOnce(new DOMException("Timed out", "TimeoutError"))
      .mockResolvedValueOnce(response(rss(item())));

    await expect(collectCandidates()).resolves.toHaveLength(1);
  });

  it("uses RSS when GDELT returns an HTTP error", async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock
      .mockResolvedValueOnce(response("unavailable", 503))
      .mockResolvedValueOnce(response(rss(item())));

    await expect(collectCandidates()).resolves.toHaveLength(1);
  });

  it("fails cleanly when RSS times out or returns an HTTP error", async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock
      .mockResolvedValueOnce(response(JSON.stringify({ articles: [] })))
      .mockRejectedValueOnce(new DOMException("Timed out", "TimeoutError"));

    await expect(collectCandidates()).rejects.toThrow();

    fetchMock
      .mockResolvedValueOnce(response(JSON.stringify({ articles: [] })))
      .mockResolvedValueOnce(response("unavailable", 502));

    await expect(collectCandidates()).rejects.toThrow("Google News RSS returned HTTP 502");
  });

  it("returns a failure when both providers fail", async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock
      .mockRejectedValueOnce(new Error("GDELT offline"))
      .mockRejectedValueOnce(new Error("RSS offline"));

    await expect(collectCandidates()).rejects.toThrow("RSS offline");
  });
});
