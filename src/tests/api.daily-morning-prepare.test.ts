import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  collectCandidates,
  deduplicate,
  normalize,
  parseGoogleNewsRss,
} from "../routes/api.daily-morning-prepare";

type ItemFields = {
  title?: string;
  link?: string;
  pubDate?: string;
  source?: string;
};

const rss = (items: string) =>
  `<?xml version="1.0"?><rss><channel>${items}</channel></rss>`;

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
    const articles = parseGoogleNewsRss(
      rss(item({ title: "<![CDATA[ Rwanda &amp; Africa ]]>" })),
    );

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
    const missingUrl = item().replace(
      "<link>https://example.com/story</link>",
      "",
    );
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
    expect(normalize({ title: "ok", url: "***example.com" })).toBeNull();
  });

  it("removes duplicate canonical URLs", () => {
    const articles = parseGoogleNewsRss(
      rss(item() + item({ title: "Duplicate title" })),
    );

    expect(articles).toHaveLength(1);
    expect(
      deduplicate([{ url: "https://a.test" }, { url: "https://a.test" }]),
    ).toHaveLength(1);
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

    await expect(collectCandidates()).rejects.toThrow(
      "Google News RSS: http_502",
    );
  });

  it("returns a failure when both providers fail", async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock
      .mockRejectedValueOnce(new Error("GDELT offline"))
      .mockRejectedValueOnce(new Error("RSS offline"));

    await expect(collectCandidates()).rejects.toThrow(
      "No Daily Morning source provider returned valid articles. | " +
        "GDELT: provider_error | Google News RSS: provider_error",
    );
  });

  it(
    "redacts arbitrary provider error messages and URL query secrets",
    async () => {
        const fetchMock = vi.mocked(globalThis.fetch);
        fetchMock
          .mockRejectedValueOnce(
            new Error(
              "request failed https://provider.test/feed?token=sentinel-secret",
            ),
          )
          .mockRejectedValueOnce(new Error("parser leaked sentinel-secret"));
  
        let diagnostic = "";
        try {
          await collectCandidates();
        } catch (error) {
          diagnostic = error instanceof Error ? error.message : String(error);
        }
  
        expect(diagnostic).toContain("GDELT: provider_error");
        expect(diagnostic).toContain("Google News RSS: provider_error");
        expect(diagnostic).not.toContain("sentinel-secret");
        expect(diagnostic).not.toContain("provider.test");
        expect(diagnostic).not.toContain("token=");
      },
    );
  
    it(
      "labels provider timeouts without exposing exception messages",
      async () => {
        const fetchMock = vi.mocked(globalThis.fetch);
        fetchMock
          .mockRejectedValueOnce(
            new DOMException("sensitive timeout details", "TimeoutError"),
          )
          .mockRejectedValueOnce(
            new DOMException("another sensitive timeout", "TimeoutError"),
          );
  
        await expect(collectCandidates()).rejects.toThrow(
          "No Daily Morning source provider returned valid articles. | " +
            "GDELT: timeout | Google News RSS: timeout",
        );
      },
    );
  
    it(
      "reports an empty GDELT result and an invalid RSS feed together",
      async () => {
        const fetchMock = vi.mocked(globalThis.fetch);
        fetchMock
          .mockResolvedValueOnce(response(JSON.stringify({ articles: [] })))
          .mockResolvedValueOnce(response("<rss><channel></channel></rss>"));
  
        await expect(collectCandidates()).rejects.toThrow(
          "GDELT: no_valid_articles | Google News RSS: no_valid_articles",
        );
      },
    );
  });
  
  const { getAdminMock } = vi.hoisted(() => ({
    getAdminMock: vi.fn(),
  }));
  
  vi.mock("@/lib/public.server", () => ({ getAdmin: getAdminMock }));
  
  import { prepareDailyMorningEdition } from "../routes/api.daily-morning-prepare";
  
  function makeAdmin(
    options: {
      existing?: { id: string; status: string } | null;
      lookupError?: { message: string } | null;
      insertError?: { code?: string; message: string } | null;
    } = {},
  ) {
    const insertedRows: Record<string, unknown>[] = [];
    type QueryChain = {
      select: ReturnType<typeof vi.fn>;
      eq: ReturnType<typeof vi.fn>;
      maybeSingle: ReturnType<typeof vi.fn>;
      insert: ReturnType<typeof vi.fn>;
      single: ReturnType<typeof vi.fn>;
    };
    const chain = {} as QueryChain;
    Object.assign(chain, {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: options.existing ?? null,
        error: options.lookupError ?? null,
      }),
      insert: vi.fn((row: Record<string, unknown>) => {
        insertedRows.push(row);
        return chain;
      }),
      single: vi.fn().mockResolvedValue({
        data: options.insertError ? null : { id: "draft-123" },
        error: options.insertError ?? null,
      }),
    },
  );
  return { admin: { from: vi.fn(() => chain) }, chain, insertedRows };
}

describe("Daily Morning prepare API", () => {
  const originalSecret = process.env.CRON_SECRET;

  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal("fetch", vi.fn());
    process.env.CRON_SECRET = "test-cron-secret";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    if (originalSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = originalSecret;
  });

  it(
    "rejects requests when CRON_SECRET is missing or authorization is wrong",
    async () => {
      const request = () =>
        new Request("https://example.test/api/daily-morning-prepare");
      delete process.env.CRON_SECRET;
      expect((await prepareDailyMorningEdition(request())).status).toBe(401);
  
      process.env.CRON_SECRET = "test-cron-secret";
      const wrong = new Request(
        "https://example.test/api/daily-morning-prepare",
        {
        headers: { authorization: "***" },
      });
      expect((await prepareDailyMorningEdition(wrong)).status).toBe(401);
      expect(getAdminMock).not.toHaveBeenCalled();
    },
  );

  it(
    "returns the existing edition without contacting news providers",
    async () => {
      const { admin } = makeAdmin({
        existing: { id: "edition-1", status: "published" },
      });
      getAdminMock.mockResolvedValue(admin);
      const fetchMock = vi.mocked(globalThis.fetch);
      const request = new Request(
        "https://example.test/api/daily-morning-prepare",
        {
        headers: { authorization: "Bearer test-cron-secret" },
      });
  
      const response = await prepareDailyMorningEdition(request);
      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toMatchObject({
        ok: true,
        status: "already_exists",
        editionStatus: "published",
      });
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("returns 500 when the edition lookup fails", async () => {
    const { admin } = makeAdmin({
      lookupError: { message: "database unavailable" },
    });
    getAdminMock.mockResolvedValue(admin);
    const request = new Request(
      "https://example.test/api/daily-morning-prepare",
      {
      headers: { authorization: "Bearer test-cron-secret" },
    });

    expect((await prepareDailyMorningEdition(request)).status).toBe(500);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it("treats a unique-key race as already prepared", async () => {
    const { admin } = makeAdmin({
      insertError: { code: "23505", message: "duplicate" },
    });
    getAdminMock.mockResolvedValue(admin);
    vi.mocked(globalThis.fetch).mockResolvedValueOnce(
      response(
        JSON.stringify({
          articles: [
            { title: "Rwanda update", url: "https://example.com/story" },
          ],
        }),
      ),
    );
    const request = new Request(
      "https://example.test/api/daily-morning-prepare",
      {
      headers: { authorization: "Bearer test-cron-secret" },
    });

    const result = await prepareDailyMorningEdition(request);
    expect(result.status).toBe(200);
    await expect(result.json()).resolves.toMatchObject({
      ok: true,
      status: "already_prepared",
    });
  });

  it(
    "stores only an unpublished draft after successful source collection",
    async () => {
      const { admin, chain, insertedRows } = makeAdmin();
      getAdminMock.mockResolvedValue(admin);
      vi.mocked(globalThis.fetch).mockResolvedValueOnce(
        response(
          JSON.stringify({
            articles: [
              { title: "Rwanda update", url: "https://example.com/story" },
            ],
          }),
        ),
      );
      const request = new Request(
        "https://example.test/api/daily-morning-prepare",
        {
        headers: { authorization: "Bearer test-cron-secret" },
      });
  
      const result = await prepareDailyMorningEdition(request);
      expect(result.status).toBe(200);
      expect(insertedRows).toHaveLength(1);
      expect(insertedRows[0]).toMatchObject({
        status: "draft",
        published_at: null,
        created_by: null,
        language: "en",
      });
      expect(chain.insert).toHaveBeenCalledTimes(1);
      await expect(result.json()).resolves.toMatchObject({
        status: "draft_prepared",
        published: false,
      });
    },
  );

  it("returns 500 for non-duplicate draft insert failures", async () => {
    const { admin } = makeAdmin({
      insertError: { code: "XX000", message: "write failed" },
    });
    getAdminMock.mockResolvedValue(admin);
    vi.mocked(globalThis.fetch).mockResolvedValueOnce(
      response(
        JSON.stringify({
          articles: [
            { title: "Rwanda update", url: "https://example.com/story" },
          ],
        }),
      ),
    );
    const request = new Request(
      "https://example.test/api/daily-morning-prepare",
      {
      headers: { authorization: "Bearer test-cron-secret" },
    });

    expect((await prepareDailyMorningEdition(request)).status).toBe(500);
  });
});

describe("Daily Morning public RSS parsing", () => {
  const rss = (title: string) =>
    [
      "<rss><channel><item><title>",
      title,
      "</title><link>https://example.com/story</link>",
      "<source>Example News</source></item></channel></rss>",
    ].join("");

  it("decodes valid decimal and hexadecimal XML character references", () => {
    expect(
      parseGoogleNewsRss(rss("Rwanda &#233;conomie &#x1F30D;"))[0]?.title,
    ).toBe(
      "Rwanda économie 🌍",
    );
  });

  it(
    "preserves invalid XML code points instead of throwing or corrupting the feed",
    () => {
    expect(
      parseGoogleNewsRss(rss("Rwanda &#0; &#xD800; update"))[0]?.title,
    ).toBe(
      "Rwanda &#0; &#xD800; update",
    );
  });

  it("decodes named and numeric entities without double-decoding", () => {
    expect(parseGoogleNewsRss(rss("R&amp;D &#38; Africa"))[0]?.title).toBe(
      "R&D & Africa",
    );
  });
});
