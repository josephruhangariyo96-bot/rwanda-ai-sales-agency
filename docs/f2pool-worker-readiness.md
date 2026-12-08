# F2Pool worker readiness gate

The worker must not claim queue jobs until all of the following are true:

- An operator has explicitly enabled the worker with a server-side feature flag.
- A permission-level-1 parser adapter is actually registered with a callable parse function and a bounded version identifier.
- The dispatch and ingestion HMAC secrets are configured server-side.
- The global database kill switch is enabled; the leased-source RPC independently rechecks it before returning any watcher bearer URL.

The readiness helper checks for a registered parser object, not a caller-supplied boolean. A version string alone is not proof that a parser exists. The worker build must register the reviewed parser implementation. Until that adapter exists, the claim endpoint returns `collector_not_ready` before calling the lease RPC. This prevents jobs from being leased and left to expire while no reviewed parser can process them. The parser is intentionally `null` in the current worker build; setting an environment flag or parser version cannot bypass this code-level gate.

Permission level 1 only. Never parse or ingest revenue, unpaid balances, payout state, or payment identifiers. Telemetry is observed, not independently verified, and never credits member balances.
