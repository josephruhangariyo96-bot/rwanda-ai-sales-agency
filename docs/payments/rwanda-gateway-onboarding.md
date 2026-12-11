# Rwanda payment gateway onboarding

## Customer payment choices

The AI Market order form records the customer's preferred method:

- MTN MoMo (RWF)
- Airtel Money (RWF)
- Visa / Mastercard (RWF or USD, subject to merchant/provider approval)
- USDT TRC20 (USD)

The preference is not proof of payment. The administrator confirms the final quote and issues a payment request. A payment is revenue only after the receiving provider/account confirms settlement.

## Preferred gateway candidate: UrubutoPay

UrubutoPay's public merchant information describes:
- MTN Mobile Money and Airtel Money collections in RWF.
- Visa, Mastercard and BK Prepaid hosted card checkout in RWF or USD.
- A REST API, test API keys, payment-status notifications/webhooks, and idempotent transaction IDs.
- Merchant onboarding and server IP allowlisting before production use.

Official merchant portal: https://urubutopay.rw/
Merchant onboarding: https://urubutopay.rw/
Developer contact: bktechouse@bk.rw

DPO Pay by Network and Pesapal are alternative Rwanda-capable providers if UrubutoPay onboarding or API access is unsuitable.

## Credentials required before implementation can be activated

Obtain these directly from the approved merchant dashboard/provider:
- Merchant code
- Service code
- API key (test and live separately)
- Webhook/callback authentication details
- Provider API base URL and exact hosted-checkout response schema
- Confirmation of allowed currencies, fees, settlement account and card brands
- Server IP allowlisting requirements

Store credentials only as server-side Vercel environment variables. Never put them in VITE_ variables, browser code, GitHub commits, SQL migrations, chat messages, or customer-visible HTML.

Suggested server-only names (confirm exact provider credential semantics first):
- URUBUTOPAY_API_KEY
- URUBUTOPAY_MERCHANT_CODE
- URUBUTOPAY_SERVICE_CODE
- URUBUTOPAY_WEBHOOK_SECRET
- URUBUTOPAY_API_BASE_URL

## Integration acceptance checklist

1. Initiate checkout server-side with a unique order/payment reference and idempotency key.
2. Redirect cardholders to the provider-hosted checkout; never collect PAN, expiry, CVV or PIN on our site.
3. Validate callback authentication and independently query provider transaction status before marking a payment successful.
4. Reject mismatched amount, currency, merchant code, order reference, duplicate transaction IDs and stale callbacks.
5. Persist raw provider event IDs and a redacted audit trail; never store card data or API secrets.
6. Make webhook processing idempotent and safe for retries.
7. Record platform revenue and seller settlement only after provider-confirmed successful payment.
8. Test declined, cancelled, duplicate, timeout, late callback, currency mismatch and refund scenarios in sandbox before production.

## Current limitation

The customer form records all four preferences, but Airtel and Visa/Mastercard are not yet enabled as live payment-request methods. This requires merchant approval and the credentials/schema above. MTN MoMo manual review and USDT TRC20 manual review remain the only payment-request paths currently wired into the existing AI Market lifecycle.
