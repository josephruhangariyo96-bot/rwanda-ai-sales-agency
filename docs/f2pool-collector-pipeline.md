# F2Pool collector pipeline contract

The shared pipeline composes bounded source retrieval, a reviewed permission-level-1 parser, metric validation, and signed ingestion.

Safety properties:
- No parser means fail closed before fetching the member's bearer watcher URL.
- Parser output must pass strict normalized metric validation.
- Only hashrate, unit, worker count, and source observation time are forwarded.
- Revenue, unpaid amounts, asset and payout status are explicitly null for permission level 1.
- Successful ingestion is still labelled `observed`; it is not provider verification and never credits Hub balances.
- Parser version is returned for auditability; raw HTML and watcher URLs are not logged or persisted by this pipeline.

There is intentionally no production parser configured yet. A real parser must be developed and tested against a user-consented, permission-level-1 fixture with sensitive watcher key and personal information removed. Do not enable the collector until that review passes.

## Leased job orchestration

The shared job orchestrator composes the existing lease-source lookup, fail-closed pipeline, and settlement operation through injected server-side dependencies.

- Successful ingestion settles the lease as `completed`, while the snapshot remains `observed`.
- Temporary source-fetch and ingestion failures settle as retryable failures.
- Missing parser, invalid metrics, and parser ambiguity fail closed and settle as permanent failures.
- Source lookup failures and settlement failures return safe errors without exposing watcher URLs or upstream exception details.
- This is a tested orchestration module only. It is not wired to a deployed worker or scheduler, and it must not run until a reviewed permission-level-1 parser exists.


## Retry idempotency

The job orchestrator overrides any random event-ID factory with the stable telemetry job UUID. All attempts for one scheduled watcher job therefore use the same ingestion event key. If the ingestion request commits but its response is lost, a retry is handled by the database unique constraint as a duplicate instead of creating a second snapshot. A later scheduled slot receives a different job UUID and can create a new observation.
