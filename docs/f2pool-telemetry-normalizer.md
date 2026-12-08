# F2Pool telemetry metric validation

This module validates a normalized metrics object after a trusted provider adapter extracts it.

Accepted fields only:
- hashrate: finite, non-negative number with a bounded upper limit
- hashrateUnit: one of H/s through EH/s
- activeWorkers: safe non-negative integer with a defensive upper limit
- sourceObservedAt: valid timestamp no more than five minutes in the future or seven days old

It rejects malformed, stale, future, fractional worker counts, unsupported units, and unreasonable values. It does not parse HTML, infer revenue, or verify payouts.

The official F2Pool documentation identifies permission 1 as hashrate and worker-list access. The watcher page is a bearer URL accessible without login, so it must remain secret. This normalizer is only the validation stage; a real adapter still needs a provider fixture and review before enabling collection.
