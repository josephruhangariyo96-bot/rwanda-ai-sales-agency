# Merchant campaign operations

## Purpose

This document defines the human-reviewed workflow for merchants who enquire through AI Africa Business Hub. It is an operating procedure for the agency team, not a claim that a self-service marketplace, paid placement checkout, or advertising network is live.

## 1. Enquiry intake

Use the existing agency contact/brief form. The current form captures a contact name, email, optional phone, business name, country, service interest, message, language, and consent. The merchant-promotion call to action uses the existing `marketing` service key, which is an accepted service option in the lead schema.

During the first response, ask only for information needed to scope the request:

- Public business name and official website or social profile.
- Country of registration or operation and the markets the merchant wants to reach.
- Product/service categories, fulfilment locations, delivery limits, and customer support channel.
- A short description of the offer, intended audience, campaign objective, and proposed dates.
- Whether the merchant owns or is authorized to use submitted logos, photos, videos, product descriptions, and trademarks.

Do not request passwords, seed phrases, private keys, payment-card details, or unnecessary identity documents through the enquiry form or ordinary email.

## 2. Merchant and offer review

Before publishing or promoting anything, an assigned agency reviewer should:

1. Verify that the person requesting promotion is authorized to represent the business. Use a business-domain email, official contact channel, public business registry where available, or a documented direct confirmation.
2. Check that the business name, contact details, website and social accounts are consistent.
3. Review the product/service category and destination markets for legal restrictions, platform-policy restrictions, counterfeit indicators, misleading claims, and safety concerns.
4. Obtain explicit written approval for the final copy, images, landing page, destination URL, campaign dates, audience and spend.
5. Record the review decision and evidence in the agency's approved internal system. Restrict access to staff who need it.

Reject or pause listings where ownership is unclear, the offer appears deceptive or prohibited, required permissions are missing, or claims cannot be substantiated. Do not publish fake reviews, invented customer counts, unsupported certifications, or guaranteed revenue/sales claims.

## 3. Written campaign scope

Every proposed campaign must have a written scope accepted by the merchant before work begins. Include:

- Deliverables and channels (for example, content production, landing page, search/social campaign setup, or lead follow-up workflow).
- Target country/region, audience assumptions, language, campaign dates and approval milestones.
- Agency service fee, third-party platform fees, advertising spend, taxes where applicable, and who pays each amount.
- Whether media spend is paid directly by the merchant to the platform or handled through a separately approved process.
- Reporting cadence, measurement definitions, attribution limitations, cancellation terms and support boundaries.
- Data controller/processor responsibilities, lead handling instructions, retention period and any cross-border data transfers.

Never describe advertising budget as agency revenue. Keep client media funds, agency fees, refunds and any commissions separately identifiable in accounting. Do not collect campaign deposits or enable automated paid placements until payment-provider, consumer-protection, tax, privacy, accounting and any applicable regulatory requirements have been reviewed.

## 4. Campaign execution and reporting

Use a documented approval trail. No campaign should go live until the merchant approves the final creative and destination. Apply channel-specific advertising policies and applicable local laws in both the merchant's and target markets.

Report only metrics that the relevant channel actually provides. Depending on the campaign, these may include spend, impressions, reach, clicks, click-through rate, landing-page visits, enquiries and cost per enquiry. Define each metric and its source. Distinguish platform-reported conversions from independently verified orders. Do not promise that impressions or clicks will produce sales.

At close, provide a short report, links or copies of approved creative, spend reconciliation where applicable, outstanding actions, and a recommendation grounded in observed results.

## 5. Data protection and security

- Collect only information needed to assess and deliver the campaign.
- Obtain consent or another documented lawful basis before using contact details for campaign communications.
- Do not share merchant or customer leads with third parties without a documented purpose, appropriate notice and legal basis.
- Use role-based access, secure storage, retention limits and a documented deletion process.
- Do not put personal data, access tokens or confidential campaign credentials in GitHub issues, pull requests, public pages or chat.
- Prefer merchant-owned advertising accounts and payment methods. Grant the agency least-privilege access and remove it when the engagement ends.

## 6. Product readiness gates

The following capabilities are not implied to be live by this workflow:

- Public merchant self-registration or vendor dashboards.
- Public product listings or user-generated uploads.
- Paid placement checkout, advertising wallet or automatic merchant billing.
- Automated lead distribution, external CRM sharing or merchant analytics portal.
- Escrow, custody, exchange, crypto transfers or guaranteed campaign results.

Before building these capabilities, design and review the database schema, row-level security, tenant isolation, admin permissions, moderation queue, audit trail, consent records, abuse reporting, billing ledger, refunds, payment-provider integration, backups and incident response. Test authorization with separate merchant accounts and negative-access tests. Do not deploy a new merchant-data schema or public upload path without a separate reviewed implementation and explicit production approval.

## 7. Launch checklist

- [ ] Merchant representative and business identity reviewed.
- [ ] Offer, destination markets and restricted-category review completed.
- [ ] Rights to all supplied creative and trademarks confirmed.
- [ ] Final copy, destination URL, dates, audience and budget approved in writing.
- [ ] Agency fee, media spend and third-party costs separated in the scope.
- [ ] Privacy notice, consent and lead-handling process checked.
- [ ] Tracking and reporting definitions documented.
- [ ] Campaign approval and pause/stop contact recorded.
- [ ] Post-campaign report and data-retention action scheduled.
