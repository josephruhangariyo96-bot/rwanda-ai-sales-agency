# Pool telemetry HMAC request signer

`_shared/sign-pool-telemetry-ingest.ts` creates the exact raw JSON body and timestamp-prefixed HMAC SHA-256 signature accepted by `ingest-pool-telemetry`.

Security requirements:
- Use only in trusted server/Edge Function code.
- Keep `POOL_TELEMETRY_INGEST_SECRET` in server-side secrets; never expose it to a browser, mobile app, logs, or source control.
- Send the returned `body` unchanged with the returned headers. Re-serializing the payload after signing invalidates the signature.
- The HMAC authenticates the collector request only; it does not prove that the underlying F2Pool page is authentic or its contents are correct.
- Snapshot ingestion remains `observed`, not `verified`, and does not credit member balances.
