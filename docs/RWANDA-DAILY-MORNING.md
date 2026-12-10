# Rwanda Daily Morning

Rwanda Daily Morning is an editorial briefing module inside the single Rwanda AI Sales Agency website.

- Public page: `/daily-morning`
- Live discovery API: `/api/daily-morning`
- Admin publishing workspace: Admin dashboard → Daily Morning
- Editorial languages: Kinyarwanda (`rw`), English (`en`), and French (`fr`)

## Current functionality in the repository

- Fetches public headlines from GDELT DOC 2.0 for a rolling 24-hour window.
- Displays publisher, headline, category, publication time when available, and the original article link.
- Caches responses and handles upstream errors without fabricating headlines.
- Includes a public published-editions reader backed by `daily_morning_editions`.
- Includes an Admin panel to prepare editions, save drafts, publish/unpublish editions, and request an editable AI draft from admin-supplied source notes.
- The edition table migration is present on `main` as `20261209080000_create_daily_morning_editions.sql` (merged through PR #116). Its production application must be verified separately after the migration-history reconciliation in issue #106; do not assume that merging the file applied it to production.

## Editorial safeguards

- Treat GDELT results as discovery leads, not editorially verified facts.
- Admin must verify source notes and every factual claim before publishing.
- Link to original publishers; do not invent article summaries, quotations, statistics, dates, or sources.
- Distinguish confirmed facts, analysis, opinion, and unverified claims.
- Crypto coverage must not promise returns or imply an earning scheme is legitimate without verification.
- AI generation creates an editable draft only; it must never publish automatically.

## Remaining work

- Implement and verify a scheduled 06:00 Africa/Kigali preparation workflow. It may collect candidate headlines and create an Admin review draft, but must not auto-publish.
- Add automated source/API health checks, freshness checks, duplicate detection, and clear stale-feed alerts.
- Verify the edition migration safely in a disposable Supabase environment and reconcile production migration history under issue #106 before any production DDL or migration-history changes.
- WhatsApp delivery is not implemented. Before enabling it, integrate an approved WhatsApp Business provider, collect explicit subscriber opt-in, provide opt-out, validate templates, handle delivery failures, and keep credentials server-side. Do not send messages without those safeguards and explicit approval.

## Editorial categories

1. Rwanda
2. Africa & World
3. Business & Economy
4. AI & Technology
5. Crypto & Digital Assets
