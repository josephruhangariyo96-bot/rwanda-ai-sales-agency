export const SITE_NAME = "Rwanda AI Sales Agency";
const SITE_URL = "https://rwanda-ai-sales-agency.vercel.app";

export function pageHead(
  title: string,
  description: string,
  opts: { noindex?: boolean; path?: string } = {},
) {
  const full = title === SITE_NAME ? title : `${title} | ${SITE_NAME}`;
  const canonical = opts.path ? new URL(opts.path, SITE_URL).toString() : undefined;

  return {
    meta: [
      { title: full },
      { name: "description", content: description },
      { name: "robots", content: opts.noindex ? "noindex, nofollow" : "index, follow, max-image-preview:large" },
      { name: "googlebot", content: opts.noindex ? "noindex, nofollow" : "index, follow, max-image-preview:large" },
      { property: "og:site_name", content: SITE_NAME },
      { property: "og:title", content: full },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:locale", content: "en_RW" },
      ...(canonical ? [{ property: "og:url", content: canonical }] : []),
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: full },
      { name: "twitter:description", content: description },
    ],
    ...(canonical ? { links: [{ rel: "canonical", href: canonical }] } : {}),
  };
}
