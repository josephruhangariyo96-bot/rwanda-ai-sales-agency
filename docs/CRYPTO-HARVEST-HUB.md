# Crypto Harvest Hub — integration status

## Product boundary
Crypto Harvest Hub is being integrated into the existing Rwanda AI Sales Agency application. It is a portfolio/opportunity organizer and control plane, not a universal miner, exchange, custodian, or source of guaranteed income. Mining requires supported external hardware or a provider. Airdrops, testnets, faucets, learn-and-earn, staking, and proof-of-work mining must remain separate categories.

## Supabase foundation applied
Project: `rwanda-ai-agency` (`aqyeyeernsybazldhuaj`).

Migration: `crypto_harvest_secure_foundation`.

Tables created:
- `crypto_opportunities`: official HTTPS source, category, network, eligibility, geography, deadline, fees, payout terms, risk and verification state.
- `crypto_wallet_addresses`: public receive addresses only, owned by the signed-in user.
- `crypto_withdrawal_records`: user-entered withdrawal records; does not initiate or sign transfers.
- `crypto_referral_commissions`: commission records linked to verified provider event IDs, with disclosed rate and status.
- `crypto_audit_events`: restricted audit trail.

RLS was verified enabled on all five tables. Policies permit public reads only for verified opportunities; members manage only their own wallet addresses and withdrawal records; members read only their own commission rows; admin role manages opportunities and commissions and can read wallet/withdrawal/audit records. Admin authorization uses the existing `public.has_role(auth.uid(), 'admin')` helper and `app_role` enum.

## Required application work still outstanding
- Add the Crypto Harvest Hub route/navigation to the existing TanStack Start/Lovable app.
- Replace the localStorage-only prototype with authenticated Supabase queries and server-side authorization.
- Add owner-only admin controls and member signup/signin using existing Supabase Auth; never trust user-editable metadata for role decisions.
- Add provider integrations only after official API access and secure server-side credentials are supplied. Until then display “not connected”, never synthetic balances.
- Add queue/stop/retry for safe provider-supported checks. Never bypass CAPTCHA/KYC, automate fake engagement, or mine on visitors' phones.
- Add verified payout reconciliation before commission credits.
- Add automated tests for RLS isolation and API authorization.
- Add PWA install support within the application. A signed Android APK/AAB is not present; package only after stable HTTPS origin and Android asset links/signing are configured.

## Security issues found in existing Supabase project
The Supabase Security Advisor reports five existing SECURITY DEFINER RPC functions callable by `anon`: `create_payment_request`, `lookup_payment`, `submit_crypto_proof`, `submit_lead`, and `submit_payment_proof`. It also reports leaked-password protection disabled. These existing functions need code/permission review before changing grants, to avoid breaking public lead/payment flows. Enable leaked-password protection in Supabase Auth settings.

## Safe operating rules
- Never request or store seed phrases, private keys, wallet passwords, or signing secrets.
- Use public receive addresses only; signing and withdrawals stay in a trusted external wallet/provider with explicit user approval.
- No “unlock withdrawal” fees or guaranteed returns.
- A commission is credited only from provider-confirmed revenue and with clear member disclosure.
- Do not claim that all coins can be mined or automatically converted to USDT.


## Member route implementation (2026-12-06)

- Added `src/routes/_authenticated/crypto.tsx` as a signed-in member workspace.
- The existing `_authenticated` layout checks Supabase Auth before rendering this route.
- Members can view only verified opportunities, their own public wallet address records, and their own commission rows under the existing RLS policies.
- The page does not initiate transfers, sign transactions, mine on visitors' devices, or request secrets.
- CI follow-up: lint errors from stale generated Supabase types were addressed with narrowly scoped lint suppressions. Android build encountered Maven Central HTTP 429 rate limiting; retry after dependency repository throttling clears.
- Still required before production: successful lint/test/build, deployment verification, provider integrations and admin curation workflow, schema type regeneration, end-to-end RLS tests, and a signed/release APK.
