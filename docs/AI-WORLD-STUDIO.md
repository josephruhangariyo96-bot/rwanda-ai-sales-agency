# AI World Studio — implementation and launch plan

AI World Studio is the creator-workspace direction for Rwanda AI Sales Agency. The existing agency site remains the primary product and is extended rather than replaced.

## Available in this GitHub release

- Public `/studio` page linked from the main navigation.
- Content starter drafts for social posts, product descriptions, advertisements, video scripts and customer emails.
- Editable draft output, audience/tone/language inputs, and copyable provider prompt.
- Content planner for saving post ideas during the current browser session.
- Image-prompt builder with common aspect ratios and copy action.
- The writer can request an authenticated server-side AI draft when a supported provider key is configured; starter templates remain available when AI is not configured.

## Integrations not yet live

The repository must not imply that the following features work until they are configured and tested:

- Image and video generation APIs are not integrated into the current `/studio` page. The authenticated text-generation server function uses Gemini first and OpenRouter as a fallback when their server-side keys are configured.
- User credit ledger and paid credit packs.
- Subscription billing, card checkout and automated MTN Mobile Money collection.
- Persistent per-user content calendar and generated-content history.
- Admin credit adjustments and billing audit trail for the SaaS product.

## Secure integration requirements

1. Add provider credentials only as server-side hosting secrets. Never expose provider keys in browser bundles or commit them to Git.
2. Implement provider calls in authenticated server functions with input validation, per-user rate limits, usage metering and timeouts.
3. Charge credits only after a successful provider response. Record each debit/credit in an immutable ledger.
4. Use verified payment webhooks or provider-side transaction verification before activating subscriptions or granting credits. A submitted transaction reference alone is not proof of payment.
5. Protect all user data with authenticated server authorization and database row-level security. Admin access must be checked server-side using a trusted role claim.
6. Add tests for authorization, payment verification, credit accounting, rate limiting and provider failures before enabling paid plans.

## Suggested rollout

1. Publish and test the current public studio page.
2. Verify authenticated server-side AI text generation using the configured Gemini-first, OpenRouter-fallback provider path.
3. Add authentication-backed saved projects and a persistent calendar.
4. Add credit ledger, usage limits and admin audit trail.
5. Integrate payment provider(s), verify webhooks, then enable paid plans.
6. Add image generation; add video generation only after cost controls and provider reliability are established.

## Deploying

GitHub source changes do not automatically publish the Lovable site unless the connected deployment is configured to build from the updated branch. Review the build and test workflows, merge the feature branch into the deployment branch, and confirm the hosting deployment succeeds before announcing the new page as live.
