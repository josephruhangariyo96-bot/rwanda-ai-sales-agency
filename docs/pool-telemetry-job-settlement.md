# Telemetry job settlement and retry

This stage adds a server-only settlement boundary for a future collector.

- A worker must present the job ID and exact attempt number it claimed.
- Settlement is rejected unless the job is still processing and its lease has not expired.
- Member consent and permission level 1 are checked again before completion or retry.
- Retryable errors use bounded backoff (1, 5, 15 minutes, then 1 or 6 hours); permanent failures and exhausted attempts become terminal.
- Error codes are allowlisted and never include raw provider responses or watcher links.
- The RPC and Edge Function do not fetch F2Pool pages, create telemetry snapshots, or modify member balances/reward ledger.

The collector remains disabled. A real fetch/parser, provider source validation, snapshot ingestion and operational staging are still separate work.
