import { describe, expect, it } from "vitest";
import { buildNiceHashSignaturePayload, signNiceHashRequest } from "./nicehash-api-signing";

describe("NiceHash REST signing primitives", () => {
  const sample = {
    apiKey: "4ebd366d-76f4-4400-a3b6-e51515d054d6",
    apiSecret: "fd8a1652-728b-42fe-82b8-f623e56da8850750f5bf-ce66-4ca7-8b84-93651abc723b",
    timestamp: "1543597115712",
    nonce: "9675d0f8-1325-484b-9594-c9d6d3268890",
    organizationId: "da41b3bc-3d0b-4226-b7ea-aee73f94a518",
    method: "GET",
    path: "/main/api/v2/hashpower/orderBook",
    query: "algorithm=X16R&page=0&size=100",
  };

  it("matches the official NiceHash HMAC-SHA256 example", async () => {
    await expect(signNiceHashRequest(sample)).resolves.toBe(
      "21e6a16f6eb34ac476d59f969f548b47fffe3fea318d9c99e77fc710d2fed798",
    );
  });

  it("preserves the empty separator fields required by the signing format", () => {
    const payload = new TextDecoder().decode(buildNiceHashSignaturePayload(sample));
    expect(payload.split("\0")).toEqual([
      sample.apiKey,
      sample.timestamp,
      sample.nonce,
      "",
      sample.organizationId,
      "",
      sample.method,
      sample.path,
      sample.query,
    ]);
  });

  it("appends request bodies as raw bytes after one NUL separator", () => {
    const body = new Uint8Array([0x7b, 0x7d]);
    const payload = buildNiceHashSignaturePayload({ ...sample, body });
    expect(Array.from(payload.slice(-3))).toEqual([0, 0x7b, 0x7d]);
  });

  it("rejects lowercase methods and malformed paths", () => {
    expect(() => buildNiceHashSignaturePayload({ ...sample, method: "get" })).toThrow(
      "must be uppercase",
    );
    expect(() => buildNiceHashSignaturePayload({ ...sample, path: "/api?x=1" })).toThrow(
      "must not include a query string",
    );
  });

  it("rejects NUL and line-break control characters in signed header and URL fields", () => {
    expect(() => buildNiceHashSignaturePayload({ ...sample, apiKey: "key\u0000injected" })).toThrow(
      "ASCII control characters",
    );
    expect(() => buildNiceHashSignaturePayload({ ...sample, nonce: "nonce\r\ninjected" })).toThrow(
      "ASCII control characters",
    );
    expect(() => buildNiceHashSignaturePayload({ ...sample, query: "page=1\u007f" })).toThrow(
      "ASCII control characters",
    );
  });

  it("rejects control characters in every remaining signed header and URL field", () => {
    const cases = [
      { timestamp: "1543597115712\\nforged" },
      { organizationId: "org\\u0000forged" },
      { method: "GET\\r" },
      { path: "/api\\nforged" },
    ];

    for (const override of cases) {
      expect(() =>
        buildNiceHashSignaturePayload({ ...sample, ...override }),
      ).toThrow("ASCII control characters");
    }
  });

  it("rejects non-Latin-1 request header and URL fields instead of signing different bytes", () => {
    expect(() => buildNiceHashSignaturePayload({ ...sample, path: "/mining/雪" })).toThrow(
      "ISO-8859-1",
    );
  });
});
