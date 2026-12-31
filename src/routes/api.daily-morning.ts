import { createFileRoute } from "@tanstack/react-router";

type GdeltArticle = {
  title?: string;
  url?: string;
  domain?: string;
  seendate?: string;
  language?: string;
  sourcecountry?: string;
};

const SEARCH_QUERY =
  '(Rwanda OR Kigali OR "East Africa" OR "African economy" OR "Africa business" OR "Africa technology")';
const CATEGORY_RULES: Array<{ id: string; label: string; test: RegExp }> = [
  { id: "rwanda", label: "Rwanda", test: /rwanda|kigali|rubavu|musanze|huye|nyagatare|rwandan/i },
  {
    id: "business",
    label: "Business & Economy",
    test: /business|econom|market|bank|finance|trade|company|startup|investment|jobs|inflation/i,
  },
  {
    id: "ai",
    label: "AI & Technology",
    test: /artificial intelligence|\bai\b|technology|tech|software|digital|cyber|internet|robot|chip/i,
  },
  {
    id: "crypto",
    label: "Crypto & Digital Assets",
    test: /crypto|bitcoin|ethereum|blockchain|stablecoin|digital asset|token/i,
  },
  {
    id: "africa",
    label: "Africa & World",
    test: /africa|african|world|global|election|government|climate|health|education|security/i,
  },
];

function classify(article: GdeltArticle) {
  const text = `${article.title ?? ""} ${article.domain ?? ""}`;
  return CATEGORY_RULES.find((category) => category.test.test(text))?.id ?? "africa";
}

function safeArticle(article: GdeltArticle) {
  if (!article.title || !article.url) return null;

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(article.url);
  } catch {
    return null;
  }
  if (
    !["http:", "https:"].includes(parsedUrl.protocol) ||
    !parsedUrl.hostname ||
    parsedUrl.username ||
    parsedUrl.password
  ) {
    return null;
  }

  const publishedAt =
    article.seendate && /^\d{14}$/.test(article.seendate)
      ? article.seendate.slice(0, 4) +
        "-" +
        article.seendate.slice(4, 6) +
        "-" +
        article.seendate.slice(6, 8) +
        "T" +
        article.seendate.slice(8, 10) +
        ":" +
        article.seendate.slice(10, 12) +
        ":" +
        article.seendate.slice(12, 14) +
        "Z"
      : null;
  return {
    title: article.title.slice(0, 400),
    url: parsedUrl.toString(),
    publisher: (article.domain || parsedUrl.hostname).slice(0, 180),
    publishedAt,
    language: article.language ?? null,
    sourceCountry: article.sourcecountry ?? null,
    category: classify(article),
  };
}

function decodeXml(value: string) {
  const decodeNumericReference = (reference: string, digits: string, radix: number) => {
    const codePoint = Number.parseInt(digits, radix);
    const isXmlCharacter =
      codePoint === 0x9 ||
      codePoint === 0xa ||
      codePoint === 0xd ||
      (codePoint >= 0x20 && codePoint <= 0xd7ff) ||
      (codePoint >= 0xe000 && codePoint <= 0xfffd) ||
      (codePoint >= 0x10000 && codePoint <= 0x10ffff);
    return Number.isSafeInteger(codePoint) && isXmlCharacter
      ? String.fromCodePoint(codePoint)
      : reference;
  };

  return value
    .replace(/<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>/g, "$1")
    .replace(/&#(\\d+);/g, (reference, digits: string) =>
      decodeNumericReference(reference, digits, 10),
    )
    .replace(/&#x([\\da-f]+);/gi, (reference, digits: string) =>
      decodeNumericReference(reference, digits, 16),
    )
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function readXmlTag(item: string, tag: string) {
  const match = item.match(new RegExp("<" + tag + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + tag + ">", "i"));
  return match?.[1] ? decodeXml(match[1].trim()) : "";
}

export function parseGoogleNewsRss(xml: string) {
  return [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)]
    .map((match) => {
      const item = match[1];
      const title = readXmlTag(item, "title");
      const url = readXmlTag(item, "link");
      const source = readXmlTag(item, "source");
      const published = Date.parse(readXmlTag(item, "pubDate"));
      const seendate = Number.isFinite(published)
        ? new Date(published)
            .toISOString()
            .replace(/[-:TZ.]/g, "")
            .slice(0, 14)
        : undefined;
      return safeArticle({
        title,
        url,
        domain: source || undefined,
        seendate,
        language: "en",
      });
    })
    .filter((article): article is NonNullable<typeof article> => article !== null)
    .slice(0, 60);
}

async function getHeadlines() {
  const cacheHeaders = {
    "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
  };
  const gdeltUrl = new URL("https://api.gdeltproject.org/api/v2/doc/doc");
  gdeltUrl.search = new URLSearchParams({
    query: SEARCH_QUERY,
    mode: "ArtList",
    format: "json",
    maxrecords: "50",
    timespan: "24h",
    sort: "DateDesc",
  }).toString();

  try {
    const gdeltResponse = await fetch(gdeltUrl, {
      headers: {
        Accept: "application/json",
        "User-Agent": "RwandaDailyMorning/1.0",
      },
      signal: AbortSignal.timeout(4_500),
    });
    if (gdeltResponse.ok && (gdeltResponse.headers.get("content-type") ?? "").includes("json")) {
      const payload = (await gdeltResponse.json()) as { articles?: GdeltArticle[] };
      const articles = (Array.isArray(payload.articles) ? payload.articles : [])
        .map(safeArticle)
        .filter((article): article is NonNullable<typeof article> => article !== null)
        .slice(0, 60);
      if (articles.length > 0) {
        return Response.json(
          {
            ok: true,
            provider: "GDELT Project DOC 2.0",
            updatedAt: new Date().toISOString(),
            window: "24h",
            articles,
          },
          { headers: cacheHeaders },
        );
      }
      console.warn("[daily-morning] gdelt_empty_result");
    } else {
      console.warn("[daily-morning] gdelt_unavailable", {
        status: gdeltResponse.status,
        contentType: gdeltResponse.headers.get("content-type") ?? "unknown",
      });
    }
  } catch (error) {
    const errorName = error instanceof Error ? error.name : "UnknownError";
    console.warn("[daily-morning] gdelt_request_error", {
      kind:
        errorName === "TimeoutError" || errorName === "AbortError" ? "timeout" : "request_or_parse",
      errorName,
    });
  }

  try {
    const rssUrl = new URL("https://news.google.com/rss/search");
    rssUrl.search = new URLSearchParams({
      q: 'Rwanda OR Kigali OR "East Africa" OR "African economy" OR "Africa business" OR "Africa technology"',
      hl: "en",
      gl: "RW",
      ceid: "RW:en",
    }).toString();
    const rssResponse = await fetch(rssUrl, {
      headers: {
        Accept: "application/rss+xml, application/xml, text/xml",
        "User-Agent": "RwandaDailyMorning/1.0",
      },
      signal: AbortSignal.timeout(4_500),
    });
    if (!rssResponse.ok) {
      console.warn("[daily-morning] rss_http_error", { status: rssResponse.status });
      throw new Error("RSS provider unavailable");
    }
    const xml = await rssResponse.text();
    const articles = parseGoogleNewsRss(xml);
    if (articles.length === 0) throw new Error("RSS provider returned no valid articles");
    return Response.json(
      {
        ok: true,
        provider: "Google News RSS",
        updatedAt: new Date().toISOString(),
        window: "24h",
        articles,
      },
      { headers: cacheHeaders },
    );
  } catch (error) {
    const errorName = error instanceof Error ? error.name : "UnknownError";
    console.warn("[daily-morning] rss_request_error", {
      kind:
        errorName === "TimeoutError" || errorName === "AbortError" ? "timeout" : "request_or_parse",
      errorName,
    });
    return Response.json(
      {
        ok: false,
        error: "News sources are temporarily unavailable. Please retry shortly.",
        articles: [],
        updatedAt: null,
      },
      {
        status: 502,
        headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" },
      },
    );
  }
}

export const Route = createFileRoute("/api/daily-morning")({
  server: { handlers: { GET: () => getHeadlines() } },
});
