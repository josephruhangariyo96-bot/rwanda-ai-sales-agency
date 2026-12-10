type PasswordCheckOptions = {
  fetcher?: typeof fetch;
  sha1?: (password: string) => Promise<string>;
};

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
 * Checks a candidate password against the free HIBP Pwned Passwords range API.
 * Only the first five characters of the SHA-1 hash leave this device (k-anonymity).
 * The complete password and complete hash are never sent or stored by this helper.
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
  let response: Response;

  try {
    response = await (options.fetcher ?? fetch)(
      `https://api.pwnedpasswords.com/range/${prefix}`,
      {
        method: "GET",
        headers: { "Add-Padding": "true" },
        cache: "no-store",
        credentials: "omit",
        referrerPolicy: "no-referrer",
      },
    );
  } catch {
    throw new Error("Password security check is temporarily unavailable. Please try again.");
  }

  if (!response.ok) {
    throw new Error("Password security check is temporarily unavailable. Please try again.");
  }

  const body = await response.text();
  return body.split(/\r?\n/).some((line) => {
    const [candidateSuffix, rawCount] = line.trim().split(":");
    return candidateSuffix?.toUpperCase() === suffix && Number(rawCount) > 0;
  });
}
