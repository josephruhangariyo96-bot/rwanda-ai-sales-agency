# Rwanda Daily Morning

Rwanda Daily Morning is the editorial briefing module at `/daily-morning` inside Rwanda AI Sales Agency.

## Coverage
- Rwanda public affairs, economy, public services and society
- Africa and world news
- Business, markets and economy
- AI, software, connectivity and cybersecurity
- Crypto and digital assets, with scam and risk awareness

## Editorial requirements
- Every published item must have a source URL, publisher, publication timestamp and retrieval timestamp.
- Distinguish confirmed facts, analysis, opinion and unverified claims.
- Prefer primary sources for public notices, economic data, laws and financial disclosures.
- Do not invent headlines, quotations, statistics or market prices.
- Correct or remove material that cannot be verified.
- Crypto content must not promise returns or imply that an unverified earning scheme is legitimate.

## Automation boundary
The initial route provides the product entry point, coverage map, editorial workflow and source directory. It does not yet fetch or store live articles, generate a scheduled edition, or send WhatsApp messages. Those capabilities require approved news feeds/APIs, a scheduled job, persistent edition storage and an authorized WhatsApp Business provider. Secrets must be stored only in private server-side environment settings. Do not enable outbound messaging until opt-in, recipient management, templates and delivery failure handling are implemented and tested.

## Suggested edition schedule
Prepare the Rwanda/Kigali morning edition daily at 06:00 Africa/Kigali. Store a dated edition and allow editorial review before distribution. This is a product target, not an active scheduled job.
