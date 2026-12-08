# Rwanda Daily Morning

Rwanda Daily Morning is an editorial briefing module at `/daily-morning` inside Rwanda AI Sales Agency.

## Current functionality

- Fetches public headlines from GDELT DOC 2.0 for a rolling 24-hour window.
- Displays source publisher, headline, category, publication time when available, and the original article link.
- Caches responses to reduce upstream requests and handles upstream errors without fabricating headlines.

## Editorial safeguards

- Treat GDELT results as discovery leads, not editorially verified facts.
- Link to the original publisher; do not invent article summaries, quotations, or statistics.
- Distinguish confirmed facts, analysis, opinion, and unverified claims.
- Crypto content must not promise returns or imply an earning scheme is legitimate without verification.

## Not yet implemented

The page does not persist editions, run a scheduled 06:00 Africa/Kigali editorial digest, or send WhatsApp messages. Those require persistent storage, a scheduled workflow, editorial review, and an approved WhatsApp Business provider. Do not enable outbound messages until consent, opt-out, templates, delivery-failure handling, and server-side credentials are implemented and tested.
