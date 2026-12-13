# Organic Growth Execution Plan

Last reviewed: 2026-12-13
Primary site: https://rwanda-ai-sales-agency.vercel.app

## Goal and operating rule

Build a repeatable, low-cost path from useful public content to qualified enquiries and paid, delivered work. Do not promise visitor counts or revenue. Count only real analytics events, real enquiries, and payments confirmed through the existing review process. Do not buy traffic, buy reviews, scrape contacts, or send bulk unsolicited messages.

## Current SEO foundation (repository review)

- `public/robots.txt` allows public crawling and blocks admin/auth/API paths.
- `public/sitemap.xml` lists the public landing, service, product and information routes.
- The home page has a route-specific title and description.
- The services page has service descriptions, FAQs, internal enquiry links and Service structured data.
- The root document publishes Organization and WebSite structured data.
- Google Search Console verification HTML exists in `public/`.

These are code-level observations only. They do not prove that the production deployment serves the latest files, that Google has indexed every URL, or that analytics tracking is working. Verify those separately.

## Positioning and search intent

Lead with one clear commercial offer: practical AI and digital systems that help businesses respond to customers, market services and manage enquiries.

Use these keyword themes naturally in page copy and helpful articles:
- AI agency Rwanda
- WhatsApp Business setup Rwanda
- AI chatbot for small business
- business website design Rwanda
- digital marketing services Rwanda
- business process automation
- AI content creation for businesses

Do not create thin duplicate pages just to repeat keywords. Each public page should answer a distinct customer need and provide a clear next step.

## 30-day publishing schedule

Publish 3 useful posts per week. Adapt each post into a short vertical video and a WhatsApp Status. Use English for international reach, and translate selected posts into Kinyarwanda and French for local audiences.

| Week | Topic | Practical asset | Call to action |
|---|---|---|---|
| 1 | Why businesses miss customer enquiries | 30-second demo of a simple enquiry workflow | Request a free needs review |
| 1 | WhatsApp Business for small businesses | Setup checklist | Ask for a WhatsApp setup quote |
| 1 | What an effective business website needs | Mobile website walkthrough | Request a website proposal |
| 2 | AI chatbot: useful tasks and limits | Example FAQ conversation | Send your business FAQs |
| 2 | Turning social media interest into leads | Simple lead-tracking template | Request a lead workflow |
| 2 | Three ways to reduce repetitive admin | Short screen-recorded demo | Describe one repetitive task |
| 3 | AI Market: how merchant listings should work | Seller onboarding explainer | Ask about seller onboarding |
| 3 | AI Africa Business Hub: business visibility | Merchant profile example (clearly labelled demo) | Request a business profile |
| 3 | AI World Studio: creative production workflow | Short process demo | Request a project estimate |
| 4 | Safe and honest crypto product design | Explain telemetry vs verified rewards | Read product disclosures |
| 4 | Common website conversion mistakes | Before/after only if based on real work | Request a site review |
| 4 | Monthly lessons and FAQs | Answer real anonymized questions | Contact the agency |

Never present a mock-up, sample result, client, testimonial, mining balance or revenue figure as real.

## Reusable content structure

1. Name one specific business problem.
2. Explain one practical solution in plain language.
3. Show a real demonstration, or label it clearly as a sample.
4. State what the agency can actually deliver.
5. End with one CTA: visit the relevant page or request a quotation.

## Trackable campaign links

Use a distinct URL for each channel and campaign. Example:

- Facebook: `https://rwanda-ai-sales-agency.vercel.app/services?utm_source=facebook&utm_medium=organic_social&utm_campaign=december_services`
- WhatsApp Status: `https://rwanda-ai-sales-agency.vercel.app/services?utm_source=whatsapp&utm_medium=organic_social&utm_campaign=december_services`
- LinkedIn: `https://rwanda-ai-sales-agency.vercel.app/services?utm_source=linkedin&utm_medium=organic_social&utm_campaign=december_services`
- YouTube: `https://rwanda-ai-sales-agency.vercel.app/services?utm_source=youtube&utm_medium=organic_video&utm_campaign=december_services`

Keep campaign names lowercase and consistent. Do not count your own repeated testing as customer traffic.

## Lead handling standard

For every genuine enquiry:
1. Reply promptly and politely.
2. Confirm the business goal, target users, required features and deadline.
3. Send a written scope and quotation before requesting payment.
4. Record the enquiry source, requested service, status and next follow-up date.
5. Verify payments through the approved admin review flow; never mark a payment as received from a screenshot alone.
6. Ask for feedback only after delivery. Publish a testimonial only with the customer's permission.

## Weekly scorecard

Record these numbers every Monday:
- Visitors and pageviews by channel (only from a functioning analytics source).
- Search impressions, clicks and indexed pages (Google Search Console).
- Contact-form submissions and WhatsApp enquiries.
- Qualified leads (need, budget/scope and contact method established).
- Quotations sent.
- Orders accepted and work delivered.
- Payments actually verified.
- Top-performing content and next week's improvement.

Useful conversion calculations:
- Enquiry rate = genuine enquiries / visitors.
- Quote rate = quotations sent / genuine enquiries.
- Close rate = paid orders / quotations sent.
- Revenue = payments verified for delivered/accepted work, excluding pending requests.

## Technical verification checklist

- Open the production home page and every sitemap URL on mobile and desktop.
- Confirm `/robots.txt` and `/sitemap.xml` return HTTP 200 on production.
- Confirm every sitemap URL returns the intended page (not a 404 or fallback page).
- Inspect page titles, descriptions, canonical URLs, language metadata and social preview cards.
- In Google Search Console, verify the production domain/property, submit the sitemap, inspect the home and services URLs, and monitor indexing and search performance.
- Test contact forms and enquiry delivery end-to-end without submitting fake leads.
- Confirm analytics receives a real test event, then exclude internal/test traffic where supported.
- Do not redeploy or change production payment/security settings as part of a marketing task.

## Priorities for the next work session

1. Confirm the live production robots.txt and sitemap.xml responses.
2. Compare all sitemap entries against actual public routes and remove any non-public or missing URLs.
3. Audit route-specific titles, descriptions, canonical URLs and share previews.
4. Verify analytics event collection and establish a baseline.
5. Publish the first three genuinely useful posts and track their campaign links.
6. Keep AI Market payment changes and Crypto Harvest rewards behind their separate security and financial acceptance tests.
