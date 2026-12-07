# Server-side leased watcher source endpoint

`get-pool-telemetry-source` is a server-to-server endpoint for a trusted collector.

- Requires the existing dispatch secret in `x-chh-dispatch-secret`.
- Accepts only a job UUID and claimed attempt count; callers cannot submit a watcher URL.
- Calls the service-role-only database RPC, which rechecks the exact live lease, member ownership, provider, opt-in, and permission level 1.
- Returns the bearer watcher URL only to the authenticated collector; response is no-store.
- Does not log the URL, return page HTML, fetch F2Pool, parse metrics, settle a job, or write snapshots/balances.

Deploy only after the migration adding `get_leased_pool_watcher_source` has been applied and the dispatch secret is configured. This endpoint alone does not enable the collector or scheduler.
