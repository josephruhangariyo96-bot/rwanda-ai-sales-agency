# Pool telemetry lease concurrency guard

This migration hardens the existing server-only claim RPC.

- Uses a transaction-scoped advisory lock keyed by watcher ID, plus an active-lease check, so two workers cannot concurrently collect the same watcher.
- Retains row-level `FOR UPDATE SKIP LOCKED` for safe parallel processing across different watchers.
- Rechecks member consent and permission level 1.
- Marks pending jobs or expired processing jobs as failed when their 10-attempt limit is exhausted.
- Keeps the global collector kill switch OFF by default and returns only job IDs/metadata.

This is database queue hardening only. It does not fetch F2Pool, deploy migrations, configure secrets, schedule workers, or enable collection.
