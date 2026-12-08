# Leased F2Pool watcher source access

The source-access RPC is a narrow server-only boundary for the future collector.

- Inputs are a job UUID and its claimed attempt number.
- It returns the saved watcher URL only while that exact job is still `processing`, the attempt matches, and the lease has not expired.
- It joins watcher ownership to the job owner and rechecks F2Pool provider, member opt-in, and permission level 1 at read time.
- It returns no URL if the lease expired, was replaced, or member consent was revoked.
- EXECUTE is revoked from PUBLIC, anon, and authenticated; only service_role may call it.

The URL is a bearer credential. The caller must keep it server-side, avoid logging it, use the bounded fetch helper, and discard it after the request. This RPC does not fetch provider data, settle jobs, create snapshots, or write balances. The migration is proposed in this PR and is not applied to production.
