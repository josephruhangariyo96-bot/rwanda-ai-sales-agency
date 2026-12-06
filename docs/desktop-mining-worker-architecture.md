# Crypto Harvest Hub — Desktop Mining Worker

## Purpose
Provide an optional, user-controlled desktop companion for Windows, Linux and macOS. The companion must never pretend that a browser session mines cryptocurrency. Mining is performed by a miner selected and installed by the computer owner; the Hub displays provider-confirmed telemetry.

## Non-negotiable safety requirements
- No hidden mining, stealth persistence, browser-based CPU mining, cryptojacking, or mining on a device without the owner's informed opt-in.
- No bundled third-party miner binaries in the web app or installer. Users obtain miners from the project's official source and verify signatures/checksums when published.
- No administrator/root requirement for ordinary operation.
- No seed phrases, private keys, exchange passwords, or wallet signing. Pool worker credentials are distinct from wallet keys; store only the minimum pool credentials needed, locally using the OS credential vault.
- Clear pause/stop control, visible process status, resource limits, temperature warnings where supported, and uninstall instructions.
- No automatic startup/background operation unless the user explicitly enables it in the desktop app. Show a persistent visible indicator while mining.
- The Hub must not receive raw pool passwords or miner configuration secrets. Desktop-to-Hub authentication uses a short-lived, revocable device credential, stored hashed server-side.
- Enforce per-user device limits, token rotation/revocation, request authentication, rate limiting, and audit events.
- Do not advertise expected profits as guaranteed income. Show pool-reported balances and hashrate with source and timestamp; unknown values remain unavailable.

## Proposed architecture

### 1. Desktop companion (Tauri, preferred after dependency/security review)
- Windows x64, macOS and Linux builds.
- First release is a visible controller and telemetry client, not a miner binary distributor.
- Detect OS/CPU/GPU metadata locally with user consent; never upload serial numbers or unrelated files.
- Let the user select an installed compatible miner and review the exact command/configuration before launch.
- Launch only an explicitly selected, allowlisted executable; no arbitrary shell command input from the website.
- Stop the process cleanly and enforce user-configured CPU/GPU limits where the miner supports them.
- Display worker state, logs with secrets redacted, pause/stop and temperature/resource warnings.

### 2. Secure device-pairing protocol (implementation contract)
1. The desktop app starts pairing only after the user presses **Connect device**. It requests a pairing challenge from the Hub over HTTPS.
2. The server returns an 8-character Crockford-style code (excluding visually ambiguous characters), a 256-bit challenge secret, and a 5-minute expiry. The code is shown in the desktop app; it is not a bearer token.
3. The user signs in to the Hub in a normal browser session, opens **Devices**, enters the code, reviews the device label and operating system, and explicitly approves it.
4. The server stores only hashes of the pairing code and challenge secret, binds the challenge to the authenticated user, and consumes it atomically with device registration in a service-role-only database transaction. Expired, used and unknown codes return indistinguishable errors.
5. After approval, the desktop exchanges the challenge for a random high-entropy device credential. The server stores only its cryptographic hash; the raw credential is shown once and stored locally in the OS credential vault.
6. Device credential scopes are limited to device heartbeat and that device's own telemetry. They cannot read account data, change pool settings, withdraw funds, or approve another device.
7. Device requests use HTTPS, bearer authentication, strict schema validation, rate limits and replay-resistant timestamps/nonces where needed. Access tokens for API calls should be short-lived; device credentials are revocable.
8. The dashboard shows device name, OS, creation time, last-seen time and status. The owner can revoke any device immediately; revoked credentials must fail on the next request.
9. Pairing approval must be an authenticated, user-initiated action. Never accept a pairing code sent by email/chat from an unknown person or auto-approve a request.

### 3. Server functions (pairing foundation implemented; desktop REST API not exposed)
- `startCryptoDevicePairing` — desktop requests a challenge; server rate-limits and returns code, challenge secret, and expiry.
- `approveCryptoDevicePairing` — authenticated web session approves a challenge after showing device details; rate-limited.
- `getCryptoDevicePairingStatus` — desktop polls status using the original challenge secret; no secret or account data is returned.\n- `exchangeCryptoDevicePairing` — desktop exchanges an approved challenge for its one-time device credential; rate-limited and transactionally consumed.
- `heartbeatCryptoDevice` — paired device proves possession of its credential and updates last-seen time.
- Provider telemetry endpoint is not implemented. Client-reported earnings must never be treated as payable rewards.
- `listMyCryptoDevices` — authenticated owner lists only their own devices.
- `revokeMyCryptoDevice` — owner revokes only their own device.
- Every endpoint must verify the authenticated owner or device credential server-side. Never trust a user_id supplied by the client.

### 4. Mining provider adapters
- Initial adapter: F2Pool account/worker telemetry using its documented API and server-side credentials only where applicable.
- Future adapters require official API documentation and an explicit provider integration review.
- Pool API keys remain server-side; desktop clients never receive F2Pool admin API secrets.
- Member-owned pool accounts should use per-user provider authorization or a provider-supported read-only key. Do not reuse the site owner's admin token to expose member balances.

### 5. Web dashboard
- Show connected devices, OS, last seen, active/paused/offline state, provider, pool-reported hashrate and worker status.
- Distinguish local miner process status from provider-confirmed pool telemetry.
- Show "Not connected" rather than zero when no source is connected.
- Provide device revocation and clear troubleshooting.

## Delivery phases
- Phase 0 — completed: document platform distinctions and warn that a phone/browser session is not real PoW mining.
- Phase 1 — completed: secure pairing design contract and permission boundaries.
- Phase 2 — implemented foundation: device registry with RLS, hashed credentials, atomic one-time pairing, owner approval, device listing/revocation, server-side schema validation and IP-based pairing rate limits. GitHub PR #16 added validation tests and was merged; the merge commit's website and Android workflows passed.
- Phase 3 — next: build the desktop companion shell and pairing UX. No miner launch is included in this phase.
- Phase 4: add a reviewed, locally installed miner adapter for a supported OS/algorithm, with explicit consent, visible status, resource limits and immediate stop.
- Phase 5: connect per-user official pool telemetry and test on real user-owned hardware.
- Phase 6: signed installers, release checksums, update channel, independent security review and public rollout.

## Current project status
- Device registry, owner-only listing/revocation, pairing challenge creation, authenticated approval, one-time credential exchange, heartbeat, strict input validators and rate limiting are implemented in the web server functions and Supabase migrations.
- Pairing credentials are stored hashed server-side; the raw device credential is returned once. The desktop client must still store it in the operating system credential vault.
- GitHub merge commit `dd8006f01e202c9a98f50ada06a08cbdb7efb2f1` passed both `Verify website` and `Build Android APK` workflows, including lint, tests and build.
- The desktop worker UI, desktop REST client, OS credential-vault integration, miner process lifecycle, resource controls and per-member pool authorization are not implemented.
- Existing F2Pool integration is admin-only and reads the site's configured mining account. It is not a per-member desktop connection.
- The current F2Pool v2 integration exposes balance/income for its allowlisted currencies; hashrate and worker metrics are currently supported only for BTC, BCH and LTC.
- Production deployment of recent GitHub commits must be separately verified before claiming a feature is live. A previous Vercel deployment attempt was rejected by the account's daily deployment limit; no billing change was made.

## Acceptance criteria before enabling mining
- Tests prove a device cannot pair to another user's account or submit telemetry after revocation.
- RLS and server authorization tests cover every device endpoint.
- No API secret appears in client bundles, logs, crash reports or desktop settings exports.
- A user must explicitly approve starting a miner and can stop it immediately.
- Resource limits and visible activity indicators work on every supported OS.
- Hashrate/earnings displayed as confirmed come from the pool, not user input.
- Legal review is completed for Rwanda and every target market before monetized crypto promotion or custodial features are enabled.
