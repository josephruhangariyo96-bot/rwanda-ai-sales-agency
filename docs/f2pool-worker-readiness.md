# F2Pool worker readiness gate

The worker must not claim queue jobs until all of the following are true:

- An operator has explicitly enabled the worker with a server-side feature flag.
- A reviewed permission-level-1 parser is registered in the worker build and has a bounded version identifier.
- The dispatch and ingestion HMAC secrets are configured server-side.
- The global database kill switch is enabled; the leased-source RPC independently rechecks it before returning any watcher bearer URL.

The readiness helper is a fail-closed preflight contract. Missing prerequisites produce stable reason codes and must not trigger job claims, source lookups, watcher fetches, snapshots, or balance writes.

A parser version string alone is not proof that a parser exists. The worker build must register the parser implementation. Until that reviewed adapter exists, the collector remains unavailable and no jobs are claimed by a worker endpoint.

Permission level 1 only. Never parse or ingest revenue, unpaid balances, payout state, or payment identifiers. Telemetry is observed, not independently verified, and never credits member balances.
