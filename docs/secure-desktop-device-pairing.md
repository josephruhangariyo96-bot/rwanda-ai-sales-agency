# Secure desktop device pairing

The pairing server functions live in `src/lib/crypto-device.functions.ts`.

## Required server environment

Set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` (or the existing legacy variable `SUPABASESERVICEROLEKEY`) in the server environment. The service-role key must never use a `VITE_` prefix and must never be included in desktop/mobile builds.

## Pairing sequence

1. Desktop calls `startCryptoDevicePairing` with a device name and OS. It receives an 8-character code and a 256-bit challenge secret. The challenge expires after five minutes.
2. The user signs in to Crypto Harvest Hub in a browser and explicitly approves the code using `approveCryptoDevicePairing`.
3. Desktop polls `getCryptoDevicePairingStatus` using the code and original challenge secret. The secret proves possession of the original device request; the endpoint reveals only the challenge state.
4. Once approved, desktop calls `exchangeCryptoDevicePairing` with the code and original challenge secret. The server consumes the approved challenge conditionally and issues a random device credential once.
5. Desktop stores the credential in the operating system credential vault. It must not write it to logs, source files, plain-text config, or browser storage.
6. Desktop sends the credential to `heartbeatCryptoDevice`. The server stores only its SHA-256 hash and updates last-seen time.
7. The signed-in user can list devices and revoke one using `listMyCryptoDevices` and `revokeMyCryptoDevice`.

## Security boundaries

- Browser approval is authenticated through `requireSupabaseAuth`; the user ID comes from verified Supabase claims, never from client input.
- Service-role access is server-only. Every owner-scoped operation includes the authenticated user ID in its database filter.
- Pairing codes and challenge secrets are stored only as SHA-256 hashes. The desktop secret is high entropy and is required in addition to the short human-entered code.
- Pairing challenges expire after five minutes and are conditionally changed from approved to consumed, preventing a second successful exchange.
- Device credentials are returned only once. Revocation clears the stored credential hash, so future heartbeats fail.
- A consumed challenge whose device insert fails cannot be reused; the desktop must start a fresh pairing request.
- The current code does not yet include edge-level IP throttling, CAPTCHA, security-event alerting, or a production penetration test. Add platform-level rate limiting before public rollout.
- Heartbeat proves possession of a paired credential only. It does not prove mining, hashrate, worker activity, revenue, or payable rewards.
- Do not start a miner automatically. Any future worker must be explicitly opted into, visibly running, easy to stop, and resource-limited.

## Not yet enabled

This is the secure pairing foundation, not a production mining worker. Pool account authorization, OS credential-vault implementation, visible worker controls, signed worker updates, provider-confirmed telemetry, and security testing are separate required milestones.
