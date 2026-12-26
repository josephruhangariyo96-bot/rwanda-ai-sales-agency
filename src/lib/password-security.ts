type PasswordCheckOptions = {
  fetcher?: typeof fetch;
  sha1?: (password: string) => Promise<string>;
  timeoutMs?: number;
};

const DEFAULT_PASSWORD_CHECK_TIMEOUT_MS = 5_000;

async function sha1Hex(password: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest(
    "SHA-1",
    new TextEncoder().encode(password),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  )
    .join("")
    .toUpperCase();
}

/**
 * Privacy-preserving Pwned Passwords check.
 * Only the first five SHA-1 hash characters are sent (k-anonymity).
 * The request and response-body read are bounded so slow networks cannot
 * leave signup or password updates waiting indefinitely.
 */
export async function isPasswordCompromised(
  password: string,
  options: PasswordCheckOptions = {},
): Promise<boolean> {
  const hash = (await (options.sha1 ?? sha1Hex)(password)).toUpperCase();
  if (!/^[A-F0-9]{40}$/.test(hash)) {
    throw new Error("Password security check could not be completed.");
  }

  const prefix = hash.slice(0, 5);
  const suffix = hash.slice(5);
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? DEFAULT_PASSWORD_CHECK_TIMEOUT_MS;
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await (options.fetcher ?? fetch)(
      `https://api.pwnedpasswords.com/range/${prefix}`,
      {
        method: "GET",
        headers: { "Add-Padding": "true" },
        cache: "no-store",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: controller.signal,
      },
    );

    if (!response.ok) {
      throw new Error(
        "Password security check is temporarily unavailable. Please try again.",
      );
    }

    const body = await response.text();
    return body.split(/\r?\n/).some((line) => {
      const [candidateSuffix, rawCount] = line.trim().split(":");
      return candidateSuffix?.toUpperCase() === suffix && Number(rawCount) > 0;
    });
  } catch {
    throw new Error(
      "Password security check is temporarily unavailable. Please try again.",
    );
  } finally {
    clearTimeout(timeoutId);
  }
}
