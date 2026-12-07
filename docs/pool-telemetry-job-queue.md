# Pool telemetry job queue

## What this milestone adds

The queue-pool-telemetry-jobs Edge Function is a server-only dispatcher. It is not a collector and does not contact F2Pool. It:

- requires a server-only POOL_COLLECTOR_DISPATCH_SECRET of at least 32 characters;
- checks a global database kill switch, which defaults to disabled;
- selects at most 25 F2Pool watcher IDs belonging to members who opted in and attested permission level 1;
- creates one idempotent queue record per watcher per UTC 30-minute slot;
- never selects, returns, stores, or logs watcher URLs, API tokens, page contents, payout data, or member balances.

The queue and global control table have RLS enabled and no grants to anon or authenticated; only service_role can access them. Queue records are linked to the same member as the watcher by a composite foreign key.

## Not operational yet

This PR does not deploy the migration or Edge Function, configure secrets, enable the kill switch, create a cron schedule, claim/lease jobs, fetch F2Pool pages, parse provider data, or ingest telemetry. A separate worker must be implemented and tested before queue rows can be processed. The dispatcher response explicitly reports collector_running: false.

Do not enable the global kill switch until a permission-1-only worker, lease/retry handling, provider parser tests, redirect protections, per-watcher throttling, and staging verification are complete.
