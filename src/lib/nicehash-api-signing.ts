/**
 * Server-side NiceHash REST request signing primitives.
 *
 * This module does not make network requests, persist credentials, or grant
 * permissions. Callers must keep API secrets server-side and provision
 * member-owned, read-only API keys for the test environment first.
 */

export type NiceHashSigningInput = {
  apiKey: string;
  apiSecret: string;
  timestamp: string;
  nonce: string;
  organizationId: string;
  method: string;
  path: string;
  query?: string;
  body?: Uint8Array;
};

const encoder = new TextEncoder();

function latin1(value: string, field: string): Uint8Array {
  const bytes = new Uint8Array(value.length);
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code > 0xff) {
      throw new Error(`NiceHash ${field} must contain only ISO-8859-1 characters.`);
    }
    if (code < 0x20 || code === 0x7f) {
      throw new Error(`NiceHash ${field} must not contain ASCII control characters.`);
    }
    bytes[index] = code;
  }
  return bytes;
}

function joinWithNullSeparators(fields: Uint8Array[]): Uint8Array {
  const size = fields.reduce((total, field) => total + field.length, fields.length - 1);
  const result = new Uint8Array(size);
  let offset = 0;
  fields.forEach((field, index) => {
    if (index > 0) result[offset++] = 0;
    result.set(field, offset);
    offset += field.length;
  });
  return result;
}

/**
 * Builds the exact byte sequence described by NiceHash's official API docs.
 * The body, when present, is appended as raw bytes after one NUL separator.
 */
export function buildNiceHashSignaturePayload(input: NiceHashSigningInput): Uint8Array {
  const query = input.query ?? "";
  const required: Array<[string, string]> = [
    ["API key", input.apiKey],
    ["timestamp", input.timestamp],
    ["nonce", input.nonce],
    ["organization ID", input.organizationId],
    ["method", input.method],
    ["path", input.path],
  ];

  // Reject control characters before whitespace, method, or URL validation so
  // every signed field receives the same unambiguous security check.
  for (const [field, value] of [...required, ["query", query]]) {
    for (let index = 0; index < value.length; index += 1) {
      const code = value.charCodeAt(index);
      if (code < 0x20 || code === 0x7f) {
        throw new Error(`NiceHash ${field} must not contain ASCII control characters.`);
      }
    }
  }

  for (const [field, value] of required) {
    if (!value || value.trim() !== value) {
      throw new Error(`NiceHash ${field} is required and must not contain surrounding whitespace.`);
    }
  }

  if (input.method !== input.method.toUpperCase()) {
    throw new Error("NiceHash HTTP method must be uppercase.");
  }
  if (!input.path.startsWith("/") || input.path.includes("?")) {
    throw new Error("NiceHash path must start with / and must not include a query string.");
  }

  if (query.startsWith("?") || query.includes("#")) {
    throw new Error("NiceHash query must omit the leading ? and URL fragment.");
  }

  const fields = [
    latin1(input.apiKey, "API key"),
    latin1(input.timestamp, "timestamp"),
    latin1(input.nonce, "nonce"),
    new Uint8Array(),
    latin1(input.organizationId, "organization ID"),
    new Uint8Array(),
    latin1(input.method, "HTTP method"),
    latin1(input.path, "path"),
    latin1(query, "query"),
  ];
  const headerPayload = joinWithNullSeparators(fields);
  if (!input.body) return headerPayload;

  const payload = new Uint8Array(headerPayload.length + 1 + input.body.length);
  payload.set(headerPayload);
  payload[headerPayload.length] = 0;
  payload.set(input.body, headerPayload.length + 1);
  return payload;
}

/** Returns the lowercase hexadecimal HMAC-SHA256 signature. */
export async function signNiceHashRequest(input: NiceHashSigningInput): Promise<string> {
  if (!input.apiSecret) throw new Error("NiceHash API secret is required.");
  const key = await globalThis.crypto.subtle.importKey(
    "raw",
    encoder.encode(input.apiSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await globalThis.crypto.subtle.sign(
    "HMAC",
    key,
    buildNiceHashSignaturePayload(input),
  );
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}
