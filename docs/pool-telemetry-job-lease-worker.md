# Pool telemetry lease worker

This milestone adds an atomic job-claim stage, not a live F2Pool collector.

- The global kill switch must be enabled server-side before any jobs can be claimed; it defaults OFF.
- Every claim rechecks that the watcher still belongs to the queued member, is F2Pool, remains opted in, and is permission level 1.
- Revoked or downgraded consent cancels pending/processing jobs.
- PostgreSQL `FOR UPDATE SKIP LOCKED` leases up to 25 jobs atomically, preventing concurrent workers from claiming the same row.
- Leases expire after 30–600 seconds; a later worker can reclaim an expired processing job. Attempts are capped at 10.
- The service-role-only RPC returns IDs and lease metadata only.

The Edge Function authenticates the scheduler using the existing `POOL_COLLECTOR_DISPATCH_SECRET`. It does not expose or fetch watcher URLs. `provider_fetch_enabled` and `collector_running` are explicitly false.

Not implemented: provider-page HTTP fetch, HTML parsing, worker completion/failure RPCs, backoff policy, cron deployment, secrets configuration, and live staging. Do not enable the kill switch until those stages and security tests are complete.
