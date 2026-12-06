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
- The Hub must not receive raw pool passwords or miner configuration secrets. Desktop-to-Hub authentication uses a short-lived, revocable device token, stored hashed server-side.
- Enforce per-user device limits, token rotation/revocation, request authentication, rate limiting, and audit events.
- Do not advertise expected profits as guaranteed income. Show pool-reported balances and hashrate with source and timestamp; unknown values remain unavailable.

## Proposed architecture

1. **Desktop companion (Tauri, preferred after dependency/security review)**
   - Windows x64, macOS and Linux builds.
   - First release is a visible controller and telemetry client, not a miner binary distributor.
   - Detect OS/CPU/GPU metadata locally with user consent; never upload serial numbers or unrelated files.
   - Let the user select an installed compatible miner and review the exact command/configuration before launch.
   - Launch only an explicitly selected, allowlisted executable; no arbitrary shell command input from the website.
   - Stop the process cleanly and enforce user-configured CPU/GPU limits where the miner supports them.
   - Display worker state, logs with secrets redacted, pause/stop and temperature/resource warnings.

2. **Mining provider adapters**
   - Initial adapter: F2Pool account/worker telemetry using its documented API and server-side credentials only where applicable.
   - Future adapters require official API documentation and an explicit provider integration review.
   - Pool API keys remain server-side; desktop clients never receive F2Pool admin API secrets.
   - Member-owned pool accounts should use per-user provider authorization or a provider-supported read-only key. Do not reuse the site owner's admin token to expose member balances.

3. **Authenticated device API**
   - Device registration requires an authenticated Hub user and explicit confirmation.
   - Issue one-time pairing code; exchange for a revocable, short-lived device token.
   - Store token hash, owner, device label, OS, created/last-seen/revoked timestamps.
   - Endpoints (to be implemented after schema and RLS review):
     - register/pair device
     - heartbeat/status
     - submit signed/validated telemetry
     - revoke device
   - Never trust client-submitted earnings as payable rewards. Earnings must be independently confirmed by the pool/provider.

4. **Web dashboard**
   - Show connected devices, OS, last seen, active/paused/offline state, provider, pool-reported hashrate and worker status.
   - Distinguish local miner process status from provider-confirmed pool telemetry.
   - Show "Not connected" rather than zero when no source is connected.
   - Provide device revocation and clear troubleshooting.

## Delivery phases

- Phase 0 — completed: document platform distinctions and warn that a phone/browser session is not real PoW mining.
- Phase 1 — next: design and migrate device registry with RLS, token hashes, revocation and audit events; add authenticated pairing endpoints.
- Phase 2: build desktop companion shell and pairing UX; no mining process launch yet.
- Phase 3: implement one reviewed miner adapter per supported OS/algorithm and explicit local consent, visible status and resource limits.
- Phase 4: connect official pool telemetry and test on real user-owned hardware.
- Phase 5: signed installers, release checksums, update channel, security review and public rollout.

## Current project status

- Existing F2Pool integration is admin-only and reads the site's configured mining account. It is not a per-member desktop connection.
- The current F2Pool v2 integration exposes balance/income for its allowlisted currencies; hashrate and worker metrics are currently supported only for BTC, BCH and LTC.
- No desktop worker, device pairing API, per-member pool authorization, miner installer, or automatic mining process is implemented yet.
- Production deployment of recent GitHub commits must be separately verified before claiming a feature is live.

## Acceptance criteria before enabling mining

- Tests prove a device cannot pair to another user's account or submit telemetry after revocation.
- RLS and server authorization tests cover every device endpoint.
- No API secret appears in client bundles, logs, crash reports or desktop settings exports.
- A user must explicitly approve starting a miner and can stop it immediately.
- Resource limits and visible activity indicators work on every supported OS.
- Hashrate/earnings displayed as confirmed come from the pool, not user input.
- Legal review is completed for Rwanda and every target market before monetized crypto promotion or custodial features are enabled.
