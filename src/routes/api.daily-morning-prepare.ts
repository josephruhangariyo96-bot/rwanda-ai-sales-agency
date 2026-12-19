import { createFileRoute } from "@tanstack/react-router";

type Article = {
  title?: string;
  url?: string;
  domain?: string;
  seendate?: string;
};

const QUERY =
  '(Rwanda OR Kigali OR "East Africa" OR "African economy" OR "Africa business" OR "Africa technology")';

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

function normalize(article: Article) {
  if (!article.title?.trim() || !article.url) return null;
  try {
    const url = new URL(article.url);
    if (
      !["https:", "http:"].includes(url.protocol) ||
      url.username ||
      url.password
    ) {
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

async function collectCandidates() {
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
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) {
    throw new Error(`GDELT returned HTTP ${response.status}`);
  }
  const payload = (await response.json()) as { articles?: Article[] };
  const seen = new Set<string>();
  return (Array.isArray(payload.articles) ? payload.articles : [])
    .map(normalize)
    .filter((article): article is NonNullable<typeof article> => {
      if (!article || seen.has(article.url)) return false;
      seen.add(article.url);
      return true;
    })
    .slice(0, 30);
}

async function prepare(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { getAdmin } = await import("@/lib/public.server");
  const admin = await getAdmin();
  const editionDate = kigaliDate();

  const { data: existing, error: lookupError } = await admin
    .from("daily_morning_editions")
    .select("id,status,title")
    .eq("edition_date", editionDate)
    .eq("language", "en")
    .maybeSingle();

  if (lookupError) {
    console.error(
      "[Daily Morning prepare] Existing edition lookup failed",
      lookupError.message,
    );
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
      note:
        "Existing admin edition was preserved; scheduled preparation never overwrites it.",
    });
  }

  let articles: ReturnType<typeof normalize>[];
  try {
    articles = await collectCandidates();
  } catch (error) {
    console.error(
      "[Daily Morning prepare] Source collection failed",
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

  const sourceUrls = articles.map((article) => article!.url);
  const body = [
    `Automatic source-review draft for ${editionDate} (Africa/Kigali).`,
    "This is an editorial review queue, not a published news article.",
    "Verify every headline against its original publisher, check relevance to Rwanda, and rewrite or remove items before publication.",
    "",
    ...articles.map(
      (article, index) =>
        `${index + 1}. ${article!.title}\nPublisher: ${article!.publisher}\nSource: ${article!.url}`,
    ),
  ].join("\n\n");

  const { data: inserted, error: insertError } = await admin
    .from("daily_morning_editions")
    .insert({
      edition_date: editionDate,
      language: "en",
      title: `Daily Morning source review — ${editionDate}`,
      summary:
        `${articles.length} candidate headlines collected for admin verification. Not published.`,
      content: [{ type: "text", body }],
      source_urls: sourceUrls,
      status: "draft",
      created_by: null,
      published_at: null,
    })
    .select("id")
    .single();

  if (insertError) {
    // A concurrent run may have inserted today's unique (date, language) row.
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
    note: "Admin review and manual publication are required. No AI facts or rewards were generated.",
  });
}

export const Route = createFileRoute("/api/daily-morning-prepare")({
  server: {
    handlers: {
      GET: ({ request }) => prepare(request),
      POST: ({ request }) => prepare(request),
    },
  },
});
