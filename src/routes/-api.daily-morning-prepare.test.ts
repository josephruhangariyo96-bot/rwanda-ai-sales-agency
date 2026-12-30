import { describe, expect, it } from "vitest";
import { parseGoogleNewsRss, providerFailure } from "./api.daily-morning-prepare";

describe("Daily Morning Google News RSS parsing", () => {
  it("decodes decimal and hexadecimal XML character references", () => {
    const articles = parseGoogleNewsRss(`
      <rss><channel><item>
        <title>Rwanda &#8217;s AI &amp; tech &#x1F680;</title>
        <link>https://example.com/story?a=1&amp;b=2</link>
        <source>Example &#x50;ublisher</source>
        <pubDate>Tue, 29 Dec 2026 08:00:00 GMT</pubDate>
      </item></channel></rss>
    `);

    expect(articles).toHaveLength(1);
    expect(articles[0].title).toBe("Rwanda ’s AI & tech 🚀");
    expect(articles[0].url).toBe("https://example.com/story?a=1&b=2");
    expect(articles[0].publisher).toBe("Example Publisher");
    expect(articles[0].seenAt).toBe("2026-12-29T08:00:00.000Z");
  });

  it("leaves invalid XML code points untouched instead of throwing", () => {
    const articles = parseGoogleNewsRss(`
      <rss><channel><item>
        <title>Invalid &#0; reference</title>
        <link>https://example.com/invalid</link>
      </item></channel></rss>
    `);

    expect(articles).toHaveLength(1);
    expect(articles[0].title).toBe("Invalid &#0; reference");
  });
});

describe("Daily Morning provider failure classification", () => {
  it("distinguishes provider timeouts", () => {
    const timeout = Object.assign(new Error("request timed out"), {
      name: "TimeoutError",
    });

    expect(providerFailure("GDELT", { status: "rejected", reason: timeout })).toBe(
      "GDELT: timeout",
    );
  });

  it("records HTTP status codes without exposing response bodies", () => {
    expect(
      providerFailure("Google News RSS", {
        status: "rejected",
        reason: new Error("Google News RSS returned HTTP 429"),
      }),
    ).toBe("Google News RSS: http_429");
  });

  it("classifies network failures and unknown provider errors", () => {
    expect(
      providerFailure("GDELT", {
        status: "rejected",
        reason: new TypeError("fetch failed"),
      }),
    ).toBe("GDELT: network_error");

    expect(
      providerFailure("GDELT", {
        status: "rejected",
        reason: "unexpected",
      }),
    ).toBe("GDELT: provider_error");
  });

  it("distinguishes an empty successful response from a rejected provider", () => {
    expect(providerFailure("GDELT", { status: "fulfilled", value: [] })).toBe(
      "GDELT: no_valid_articles",
    );
  });
});
