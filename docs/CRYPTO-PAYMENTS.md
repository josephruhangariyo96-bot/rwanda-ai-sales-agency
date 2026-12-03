# USDT TRC20 payment setup and verification

## Current implementation status

The Lovable project contains a payment-request flow that supports a crypto method in its server-side code, but the receiving wallet is deliberately disabled until the owner configures a valid TRON address in the private project settings. A customer-submitted transaction hash is proof for review, not proof of settlement. There is no configured blockchain indexer or payment processor, so automatic on-chain verification must not be claimed.

## Owner setup

1. Create or use a dedicated business wallet that can receive USDT on the TRON (TRC20) network.
2. Verify the address independently in the wallet app. A TRON address normally starts with T and is 34 characters long.
3. Configure the receiving address in the project's authenticated admin settings if that setting is exposed, or through the server-side settings record. Do not put seed phrases, private keys, or exchange login details in source code, browser code, chat, or GitHub.
4. Enable crypto payments only after the wallet address and network have been checked.
5. Display the asset and network together: **USDT — TRON (TRC20)**. Warn customers not to send ERC20, BEP20, or other networks to a TRC20 address.

## Customer flow

1. Customer creates a payment request and receives a unique reference.
2. Site displays the configured receiving address, asset and network, and exact amount due.
3. Customer sends USDT using TRC20 and submits the request reference, email and transaction hash.
4. The request remains **submitted / awaiting verification**. The site must never mark it verified merely because a hash was entered.
5. Admin independently checks the transaction on a trusted TRON explorer or wallet, confirming successful status, correct destination, USDT contract/token, network, amount, and reference/order matching where available.
6. Only an authorized admin marks the payment verified. Record who reviewed it and when.

## Production requirements

- Validate all customer input on the server.
- Rate-limit payment creation and proof submission.
- Bind each payment proof to both its unique reference and the customer's email.
- Prevent duplicate transaction hashes from being applied to multiple orders.
- Do not trust a client-side success message.
- Keep wallet secrets and provider API credentials server-side.
- If automatic verification is later added, use a reputable provider or independently operated TRON node/indexer, verify the confirmed transaction and token contract, destination, amount and confirmations, and make webhook processing authenticated and idempotent.
- Keep manual admin verification as a fallback.

## Important

A valid-looking transaction hash does not guarantee that a payment was sent, confirmed, or sent to the correct wallet. Never release paid services until the transaction has been independently verified.
