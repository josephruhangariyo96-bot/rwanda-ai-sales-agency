# NiceHash read-only integration preparation

Status: signing primitive only; no provider connection or mining integration is enabled.

## Safety model

- Members must own and fund their own NiceHash accounts.
- Start with the TEST environment at `https://test.nicehash.com` and API host `https://api-test.nicehash.com`.
- Provision only the minimum read permissions required for the first evaluation (for example wallet view and mining statistics view). Do not grant withdrawal, address-whitelist, order-placement, pool-management, or rig-management permissions.
- API key, API secret, and organization ID must never be sent to the browser, logged, committed, or pasted into chat.
- The API secret must be held in an approved server-side encrypted credential store with member-level access isolation before any endpoint is connected. This PR does not create that store.
- Testnet balances and activity are not real mining income and must never enter member balances, commissions, or payout workflows.

## Implemented in this PR

`src/lib/nicehash-api-signing.ts` builds the byte payload and computes HMAC-SHA256 signatures according to the official NiceHash API documentation. The test suite includes NiceHash's published signing example and validation for separator placement, request bodies, method casing, path shape, and ISO-8859-1 encoding.

This is deliberately a pure utility: it performs no fetch, stores no credentials, creates no orders, and cannot withdraw funds.

## Required before any live connection

1. Approve a secure per-member server-side credential storage design and key-management mechanism.
2. Confirm each member's product and Rwanda eligibility with NiceHash, including KYC and 2FA requirements.
3. Add an authenticated server endpoint that retrieves only read-only wallet/mining data from the test environment.
4. Verify member ownership, event identity, timestamps, asset amounts, and replay protection before displaying rewards.
5. Keep settlement and payouts disabled until independent production provider events and reconciliation tests pass.

Official references:

- https://www.nicehash.com/docs/
- https://www.nicehash.com/support/general-help/organizations/organization-permissions
- https://www.nicehash.com/legal-privacy/terms
