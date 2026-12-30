import { createFileRoute } from "@tanstack/react-router";

type Article = {
  title?: string;
  url?: string;
  domain?: string;
  seendate?: string;
};

const QUERY = [
  '(Rwanda OR Kigali OR "East Africa" OR',
  '"African economy" OR "Africa business" OR "Africa technology")',
].join(" ");

function kigaliDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Kigali",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value]),
  );
  return `${values.year}-${values.month}-${values.day}`;
}

export function normalize(article: Article) {
  if (!article.title?.trim() || !article.url) return null;
  try {
    const url = new URL(article.url);
    if (url.protocol !== "https:" || url.username || url.password) {
      return null;
    }
    return {
      title: article.title.trim().slice(0, 400),
      url: url.toString(),
      publisher: (article.domain || url.hostname).slice(0, 180),
      seenAt: article.seendate ?? null,
    };
  } catch {
    return null;
  }
}

export function deduplicate<T extends { url: string }>(articles: T[]) {
  const seen = new Set<string>();
  return articles.filter((article) => {
    if (seen.has(article.url)) return false;
    seen.add(article.url);
    return true;
  });
}

function decodeXml(value: string) {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(x[0-9a-f]+|[0-9]+);/gi, (entity, code: string) => {
      const codePoint =
        code[0].toLowerCase() === "x"
          ? Number.parseInt(code.slice(1), 16)
          : Number.parseInt(code, 10);
      const isValidXmlCodePoint =
        codePoint === 0x9 ||
        codePoint === 0xa ||
        codePoint === 0xd ||
        (codePoint >= 0x20 && codePoint <= 0xd7ff) ||
        (codePoint >= 0xe000 && codePoint <= 0xfffd) ||
        (codePoint >= 0x10000 && codePoint <= 0x10ffff);
      return isValidXmlCodePoint ? String.fromCodePoint(codePoint) : entity;
    })
    .replace(/&amp;/g, "&");
}

function readXmlTag(item: string, tag: string) {
  const match = item.match(
    new RegExp("<" + tag + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + tag + ">", "i"),
  );
  return match?.[1] ? decodeXml(match[1].trim()) : "";
}

export function parseGoogleNewsRss(xml: string) {
  const articles = [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)]
    .map((match) => {
      const item = match[1];
      const title = readXmlTag(item, "title");
      const url = readXmlTag(item, "link");
      const source = readXmlTag(item, "source");
      const publishedAt = Date.parse(readXmlTag(item, "pubDate"));
      const seendate = Number.isFinite(publishedAt)
        ? new Date(publishedAt).toISOString()
        : undefined;
      return normalize({ title, url, domain: source || undefined, seendate });
    })
    .filter(
      (article): article is NonNullable<typeof article> => article !== null,
    )
    .slice(0, 30);

  return deduplicate(articles);
}

async function collectFromGdelt() {
  const endpoint = new URL("https://api.gdeltproject.org/api/v2/doc/doc");
  endpoint.search = new URLSearchParams({
    query: QUERY,
    mode: "ArtList",
    format: "json",
    maxrecords: "40",
    timespan: "24h",
    sort: "DateDesc",
  }).toString();

  const response = await fetch(endpoint, {
    headers: {
      Accept: "application/json",
      "User-Agent": "RwandaDailyMorning/1.0",
    },
    signal: AbortSignal.timeout(4_000),
  });
  if (!response.ok) throw new Error(`GDELT returned HTTP ${response.status}`);
  const payload = (await response.json()) as { articles?: Article[] };
  return deduplicate(
    (Array.isArray(payload.articles) ? payload.articles : [])
      .map(normalize)
      .filter(
        (article): article is NonNullable<typeof article> => article !== null,
      )
      .slice(0, 30),
  );
}

async function collectFromGoogleNews() {
  const endpoint = new URL("https://news.google.com/rss/search");
  endpoint.search = new URLSearchParams({
    q: QUERY,
    hl: "en",
    gl: "RW",
    ceid: "RW:en",
  }).toString();

  const response = await fetch(endpoint, {
    headers: {
      Accept: "application/rss+xml, application/xml, text/xml",
      "User-Agent": "RwandaDailyMorning/1.0",
    },
    signal: AbortSignal.timeout(4_000),
  });
  if (!response.ok) {
    throw new Error(`Google News RSS returned HTTP ${response.status}`);
  }
  return parseGoogleNewsRss(await response.text());
}

export function providerFailure(
  name: string,
  result: PromiseSettledResult<unknown>,
) {
  if (result.status === "fulfilled") return `${name}: no_valid_articles`;

  const reason = result.reason;
  if (
    (reason instanceof Error &&
      (reason.name === "AbortError" || reason.name === "TimeoutError")) ||
    (typeof DOMException !== "undefined" &&
      reason instanceof DOMException &&
      reason.name === "TimeoutError")
  ) {
    return `${name}: timeout`;
  }

  if (reason instanceof Error) {
    const status = reason.message.match(/\bHTTP\s+(\d{3})\b/i)?.[1];
    if (status) return `${name}: http_${status}`;
    if (reason.name === "TypeError") return `${name}: network_error`;
  }

  return `${name}: provider_error`;
}

async function collectWithProviderMetrics(
  provider: string,
  collect: () => Promise<NonNullable<ReturnType<typeof normalize>>[]>,
) {
  const startedAt = Date.now();
  try {
    const articles = await collect();
    console.info("[Daily Morning prepare] Provider result", {
      provider,
      elapsedMs: Date.now() - startedAt,
      outcome: articles.length > 0 ? "success" : "no_valid_articles",
      articleCount: articles.length,
    });
    return articles;
  } catch (error) {
    const outcome = providerFailure(provider, {
      status: "rejected",
      reason: error,
    }).slice(provider.length + 2);
    console.warn("[Daily Morning prepare] Provider failure", {
      provider,
      elapsedMs: Date.now() - startedAt,
      outcome,
    });
    throw error;
  }
}

export async function collectCandidates() {
  // Query both providers concurrently and cap each request at four seconds so a stalled
  // external news API cannot consume the Vercel function's full execution window.
  const [gdeltResult, rssResult] = await Promise.allSettled([
    collectWithProviderMetrics("GDELT", collectFromGdelt),
    collectWithProviderMetrics("Google News RSS", collectFromGoogleNews),
  ]);

  if (gdeltResult.status === "fulfilled" && gdeltResult.value.length > 0) {
    return gdeltResult.value;
  }
  if (rssResult.status === "fulfilled" && rssResult.value.length > 0) {
    return rssResult.value;
  }

  throw new Error(
    [
      "No Daily Morning source provider returned valid articles.",
      providerFailure("GDELT", gdeltResult),
      providerFailure("Google News RSS", rssResult),
    ].join(" | "),
  );
}

export async function prepareDailyMorningEdition(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { getAdmin } = await import("@/lib/public.server");
  const admin = await getAdmin();
  const editionDate = kigaliDate();
  const { data: existing, error: lookupError } = await admin
    .from("daily_morning_editions")
    .select("id,status")
    .eq("edition_date", editionDate)
    .eq("language", "en")
    .maybeSingle();

  if (lookupError) {
    console.error("[Daily Morning prepare] Lookup failed", lookupError.message);
    return Response.json(
      { error: "Could not check today's edition." },
      { status: 500 },
    );
  }
  if (existing) {
    return Response.json({
      ok: true,
      status: "already_exists",
      editionDate,
      editionStatus: existing.status,
    });
  }

  let articles: NonNullable<ReturnType<typeof normalize>>[];
  try {
    articles = await collectCandidates();
  } catch (error) {
    console.error(
      "[Daily Morning prepare] Source providers unavailable",
      error instanceof Error ? error.message : "unknown error",
    );
    return Response.json(
      { ok: false, status: "source_unavailable", editionDate },
      { status: 502 },
    );
  }
  if (articles.length === 0) {
    return Response.json(
      { ok: false, status: "no_valid_sources", editionDate },
      { status: 502 },
    );
  }

  const sourceUrls = articles.map((article) => article.url);
  const body = [
    `Automatic source-review draft for ${editionDate} (Africa/Kigali).`,
    "This is an editorial review queue, not a published news article.",
    [
      "Verify every headline against its original publisher,",
      "check relevance to Rwanda, then rewrite or remove items before publication.",
    ].join(" "),
    "",
    ...articles.map((article, index) =>
      [
        `${index + 1}. ${article.title}`,
        `Publisher: ${article.publisher}`,
        `Source: ${article.url}`,
      ].join("\n"),
    ),
  ].join("\n\n");

  const { data: inserted, error: insertError } = await admin
    .from("daily_morning_editions")
    .insert({
      edition_date: editionDate,
      language: "en",
      title: `Daily Morning source review — ${editionDate}`,
      summary: [
        `${articles.length} candidate headlines collected`,
        "for admin verification. Not published.",
      ].join(" "),
      content: [{ type: "text", body }],
      source_urls: sourceUrls,
      status: "draft",
      created_by: null,
      published_at: null,
    })
    .select("id")
    .single();

  if (insertError) {
    if (insertError.code === "23505") {
      return Response.json({
        ok: true,
        status: "already_prepared",
        editionDate,
      });
    }
    console.error(
      "[Daily Morning prepare] Draft insert failed",
      insertError.message,
    );
    return Response.json(
      { error: "Could not save the review draft." },
      { status: 500 },
    );
  }

  return Response.json({
    ok: true,
    status: "draft_prepared",
    editionDate,
    editionId: inserted.id,
    candidateCount: articles.length,
    published: false,
    note: "Admin review and manual publication are required.",
  });
}

export const Route = createFileRoute("/api/daily-morning-prepare")({
  server: {
    handlers: {
      GET: ({ request }) => prepareDailyMorningEdition(request),
      POST: ({ request }) => prepareDailyMorningEdition(request),
    },
  },
});
