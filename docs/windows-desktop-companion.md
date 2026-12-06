# Crypto Harvest Hub — Windows desktop companion

## Current native host scaffold

- Tauri 2 Windows application shell under `src-tauri/`.
- Windows-only credential operations use the `keyring` crate Windows-native backend, backed by Windows Credential Manager.
- Only the fixed `crypto-harvest-device-credential` key is accepted.
- Credential values are length-checked; secrets are not passed through command-line arguments, URLs, or browser storage.
- Minimal Tauri capability set and a restrictive Content Security Policy.
- CI checks the frontend build and Windows-target Rust compilation.

## Not implemented / not claimed

- No miner binary, download manager, process launcher, background service, or auto-start.
- No actual mining or mining rewards.
- No signed installer or release artifact yet.
- Pairing a device does not start mining and does not guarantee rewards.

## Required before release

1. Verify Windows CI and test credential set/get/delete on a real Windows machine.
2. Wire the TypeScript credential bridge to Tauri invoke commands using an explicit, typed adapter.
3. Verify application origin and IPC exposure; keep the command surface limited to the fixed credential key.
4. Implement a visible miner controller only after an authorized pool and compatible hardware are configured.
5. Require explicit consent, CPU/memory caps, and a reliable stop control.
6. Stop only a child process created and tracked by this companion.
7. Show accepted hashrate and unpaid balance only from authenticated pool-provider telemetry.
8. Sign MSI/NSIS installers and publish SHA-256 checksums and release provenance.

## Build locally on Windows

Install the current stable Rust toolchain with the MSVC target, Bun, and Microsoft C++ Build Tools. From the repository root, run:

```powershell
bun install
bun run build
cargo check --manifest-path src-tauri/Cargo.toml --target x86_64-pc-windows-msvc
```

A release installer must not be distributed until the native host passes CI, real Windows credential-vault tests, and the security checks above.
