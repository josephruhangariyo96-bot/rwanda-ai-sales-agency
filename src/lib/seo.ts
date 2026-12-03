export const SITE_NAME = "Rwanda AI Sales Agency";
export function pageHead(title: string, description: string, opts: { noindex?: boolean } = {}) {
  const full = title === SITE_NAME ? title : `${title} | ${SITE_NAME}`;
  return {
    meta: [
      { title: full },
      { name: "description", content: description },
      { property: "og:title", content: full },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: full },
      { name: "twitter:description", content: description },
      ...(opts.noindex ? [{ name: "robots", content: "noindex, nofollow" }] : []),
    ],
  };
}