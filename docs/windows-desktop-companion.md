# Crypto Harvest Hub — Windows desktop companion

## Implemented in the web repository

- Platform-neutral desktop companion contract and miner lifecycle guard.
- Validation for local diagnostics, resource caps, and provider-confirmed F2Pool telemetry.
- A narrow Windows credential-vault IPC contract in src/lib/windows-credential-vault.ts.
- No browser storage fallback: if the native host is absent, credential-vault initialization fails closed.
- Credential values are validated and can only be read, written, or deleted under the single paired-device credential key.

## Required native Windows host work

The current repository does not yet contain a Windows executable or native host. A future signed Tauri (or equivalent) host must:

1. Implement the bridge using Windows Credential Manager or DPAPI-backed storage.
2. Restrict IPC to the exact methods and credential key declared by the TypeScript contract.
3. Keep credentials out of localStorage, IndexedDB, logs, command-line arguments, URLs, and crash reports.
4. Verify the signed application origin / IPC caller and reject arbitrary web content.
5. Implement a visible miner controller that starts only after explicit user confirmation, shows CPU and memory caps, and stops only its own child process.
6. Require an explicitly configured, authorized mining pool and show accepted work only when confirmed by the provider API.
7. Ship with no bundled miner until licensing, provenance, malware scanning, and user-consent UX are reviewed.
8. Produce signed Windows installers and publish checksums and release provenance.

## Not implemented / not claimed

- No EXE installer, Windows service, background task, or auto-start behavior.
- No Windows Credential Manager native implementation yet; only the typed IPC boundary exists.
- No miner binary download, process launch, or actual mining.
- Local hashrate is diagnostic only. It must never be presented as pool-accepted work or earnings.
- Pairing a device does not start mining and does not guarantee rewards.

## Security acceptance checks before release

- Native host stores the pairing credential in Windows Credential Manager / DPAPI.
- Credential is unavailable to ordinary browser builds and is never persisted in browser storage.
- IPC rejects unknown methods, origins, keys, and oversized inputs.
- Miner start requires explicit consent and valid pool/worker configuration.
- Stop affects only a child process created and tracked by this companion instance.
- Resource caps and visible pause/stop controls are enforced.
- Provider API confirms accepted hashrate and unpaid balance before those values are displayed as earnings-related telemetry.
- Windows installer is signed; release artifacts include SHA-256 checksums.
