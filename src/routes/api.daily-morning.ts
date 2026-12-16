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
  '(Rwanda OR Kigali OR "East Africa" OR "African economy" OR "artificial intelligence" OR technology OR cryptocurrency OR business)';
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
    test:
      /artificial intelligence|\bai\b|technology|tech|software|digital|cyber|internet|robot|chip/i,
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

async function getHeadlines() {
  const url = new URL("https://api.gdeltproject.org/api/v2/doc/doc");
  url.search = new URLSearchParams({
    query: SEARCH_QUERY,
    mode: "ArtList",
    format: "json",
    maxrecords: "75",
    timespan: "24h",
    sort: "DateDesc",
  }).toString();

  try {
    const response = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "RwandaDailyMorning/1.0",
      },
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) {
      console.warn("[daily-morning] upstream_http_error", {
        status: response.status,
        contentType: response.headers.get("content-type") ?? "unknown",
      });
      return Response.json(
        {
          ok: false,
          error: "News source is temporarily unavailable.",
          articles: [],
          updatedAt: null,
        },
        {
          status: 502,
          headers: {
            "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
          },
        },
      );
    }
    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("json")) {
      console.warn("[daily-morning] upstream_content_type_error", {
        status: response.status,
        contentType: contentType || "missing",
      });
      return Response.json(
        {
          ok: false,
          error: "News source returned an unexpected response.",
          articles: [],
          updatedAt: null,
        },
        { status: 502 },
      );
    }
    const payload = (await response.json()) as { articles?: GdeltArticle[] };
    const articles = (Array.isArray(payload.articles) ? payload.articles : [])
      .map(safeArticle)
      .filter((article): article is NonNullable<typeof article> => article !== null)
      .slice(0, 60);
    return Response.json(
      {
        ok: true,
        provider: "GDELT Project DOC 2.0",
        updatedAt: new Date().toISOString(),
        window: "24h",
        articles,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        },
      },
    );
  } catch (error) {
    // Log only a bounded error classification; never log URLs, headers, payloads, or secrets.
    const errorName = error instanceof Error ? error.name : "UnknownError";
    console.warn("[daily-morning] upstream_request_error", {
      kind:
        errorName === "TimeoutError" || errorName === "AbortError"
          ? "timeout"
          : "request_or_parse",
      errorName,
    });
    return Response.json(
      {
        ok: false,
        error: "Could not reach the news provider. Please retry shortly.",
        articles: [],
        updatedAt: null,
      },
      {
        status: 502,
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
        },
      },
    );
  }
}

export const Route = createFileRoute("/api/daily-morning")({
  server: { handlers: { GET: () => getHeadlines() } },
});
