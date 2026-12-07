# Secure desktop device pairing

The pairing server functions live in `src/lib/crypto-device.functions.ts`.

## Required server environment

Set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` (or the existing legacy variable `SUPABASESERVICEROLEKEY`) in the server environment. The service-role key must never use a `VITE_` prefix and must never be included in desktop/mobile builds.

## Pairing sequence

1. Desktop calls `startCryptoDevicePairing` with a device name and OS. It receives an 8-character code and a 256-bit challenge secret. The challenge expires after five minutes.
2. The user signs in to Crypto Harvest Hub in a browser and explicitly approves the code using `approveCryptoDevicePairing`.
3. Desktop polls `getCryptoDevicePairingStatus` using the code and original challenge secret. The secret proves possession of the original device request; the endpoint reveals only the challenge state.
4. Once approved, desktop calls `exchangeCryptoDevicePairing` with the code and original challenge secret. A service-role-only PostgreSQL function atomically consumes the approved challenge and registers the device in one transaction, then issues a random device credential once.
5. Desktop stores the credential in the operating system credential vault. It must not write it to logs, source files, plain-text config, or browser storage.
6. Desktop sends the credential to `heartbeatCryptoDevice`. The server stores only its SHA-256 hash and updates last-seen time.
7. The signed-in user can list devices and revoke one using `listMyCryptoDevices` and `revokeMyCryptoDevice`.

## Security boundaries

- Browser approval, device listing, and revocation use a client middleware that attaches the current Supabase access token; `requireSupabaseAuth` independently validates it with Supabase and derives the user ID from verified claims, never from client input.
- Service-role access is server-only. Every owner-scoped operation includes the authenticated user ID in its database filter.
- Pairing codes and challenge secrets are stored only as SHA-256 hashes. The desktop secret is high entropy and is required in addition to the short human-entered code.
- Pairing challenges expire after five minutes. The database transaction checks the secret hash, approval state, and expiry while consuming the challenge and inserting the device atomically; a failed insert rolls the consumption back.
- Device credentials are returned only once. Revocation clears the stored credential hash, so future heartbeats fail.
- Pairing creation and browser approval attempts are limited to five per source IP per ten-minute window. The IP is HMAC-SHA-256 hashed using the server service key before storage; the rate-limit table and RPC are inaccessible to `anon` and `authenticated` roles. Requests fail closed if the rate limiter is unavailable.
- **Trusted-proxy requirement:** `x-real-ip` is security-sensitive input. Deploy this endpoint only behind an ingress/reverse proxy that overwrites `x-real-ip` with the actual client address and prevents clients from reaching the application origin directly. Do not assume that an arbitrary client-supplied `x-real-ip` is trustworthy, and do not expose the origin around the trusted proxy. If the hosting platform cannot guarantee this behavior, configure an equivalent trusted client-IP source before enabling pairing rate limits.
- CAPTCHA, security-event alerting, cleanup/retention automation for old rate-limit keys, and a production penetration test are still outstanding.
- Heartbeat proves possession of a paired credential only. It does not prove mining, hashrate, worker activity, revenue, or payable rewards.
- Do not start a miner automatically. Any future worker must be explicitly opted into, visibly running, easy to stop, and resource-limited.

## Not yet enabled

This is the secure pairing foundation, not a production mining worker. Pool account authorization, OS credential-vault implementation, visible worker controls, signed worker updates, provider-confirmed telemetry, and security testing are separate required milestones.
