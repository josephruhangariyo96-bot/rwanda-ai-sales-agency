import { normalizeF2PoolReadOnlyWatcherUrl } from "./f2pool-watcher-url";

const MAX_RESPONSE_BYTES = 128 * 1024;
const REQUEST_TIMEOUT_MS = 8_000;

export type F2PoolFetchFailure =
  | "invalid_watcher_url"
  | "provider_redirect_rejected"
  | "provider_http_error"
  | "provider_content_type_invalid"
  | "provider_response_too_large"
  | "provider_response_empty"
  | "provider_timeout"
  | "provider_fetch_failed";

export type F2PoolFetchResult =
  | { ok: true; html: string; contentType: string; byteLength: number }
  | { ok: false; error: F2PoolFetchFailure };

type FetchLike = typeof fetch;

/**
 * Fetches a bounded F2Pool watcher document for server-side parsing.
 * Never log the URL or returned HTML: the URL is a bearer credential.
 * This helper intentionally does not parse metrics or mark data verified.
 */
export async function fetchF2PoolWatcherDocument(
  watcherUrl: string,
  fetchImpl: FetchLike = fetch,
): Promise<F2PoolFetchResult> {
  const safeUrl = normalizeF2PoolReadOnlyWatcherUrl(watcherUrl);
  if (!safeUrl) return { ok: false, error: "invalid_watcher_url" };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetchImpl(safeUrl, {
      method: "GET",
      redirect: "manual",
      credentials: "omit",
      cache: "no-store",
      signal: controller.signal,
      headers: { accept: "text/html" },
    });

    if (response.status >= 300 && response.status < 400) {
      await response.body?.cancel();
      return { ok: false, error: "provider_redirect_rejected" };
    }
    if (!response.ok) {
      await response.body?.cancel();
      return { ok: false, error: "provider_http_error" };
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (!/^text\/html(?:\s*;|$)/i.test(contentType)) {
      await response.body?.cancel();
      return { ok: false, error: "provider_content_type_invalid" };
    }
    if (!response.body) return { ok: false, error: "provider_response_empty" };

    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > MAX_RESPONSE_BYTES) {
          await reader.cancel();
          return { ok: false, error: "provider_response_too_large" };
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }

    if (total === 0) return { ok: false, error: "provider_response_empty" };
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    try {
      return {
        ok: true,
        html: new TextDecoder("utf-8", { fatal: true }).decode(bytes),
        contentType,
        byteLength: total,
      };
    } catch {
      return { ok: false, error: "provider_fetch_failed" };
    }
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return { ok: false, error: "provider_timeout" };
    }
    return { ok: false, error: "provider_fetch_failed" };
  } finally {
    clearTimeout(timeout);
  }
}
