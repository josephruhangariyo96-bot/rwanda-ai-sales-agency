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
