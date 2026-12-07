# F2Pool watcher source fetch boundary

This milestone adds a reusable server-side fetch primitive. It is not a deployed collector and does not parse or store telemetry.

## Security properties

- Accepts only saved-format HTTPS F2Pool watcher URLs validated by the existing allowlist helper.
- Uses GET with manual redirect handling; every 3xx response is rejected.
- Omits cookies and browser credentials, disables cache, and requests HTML only.
- Enforces an 8-second timeout and a 128 KiB streamed response limit.
- Rejects non-2xx responses, non-HTML content types, empty bodies, and invalid UTF-8.
- Returns generic error codes; it never includes the bearer URL or upstream exception text in an error.
- The returned HTML is sensitive in-memory data and must never be logged, persisted, or returned to a member/client.

## Deliberate limits

The F2Pool watcher page's stable, supported metric markup has not yet been established with a verified fixture. Therefore this helper does not guess selectors, parse values, create snapshots, complete queue jobs, or change balances. A later parser must use a real, permission-level-1 fixture and reject ambiguous/missing values. Collector authentication and active-lease/consent checks must happen before this helper is called in a server-only worker.
