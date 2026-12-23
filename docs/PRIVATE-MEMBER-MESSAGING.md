# Private member messaging

The authenticated `/messages` route provides one-to-one member conversations inside the main Rwanda AI Sales Agency website.

## Data and access

- `direct_conversations` stores the conversation envelope.
- `direct_conversation_participants` stores the two participants and each participant's read cursor.
- `direct_messages` stores message text and sender identity.
- Participant checks are enforced in database row-level security. The sender is always taken from `auth.uid()` in the guarded RPC, never from a browser-supplied sender ID.
- Clients cannot insert or delete conversations/messages directly. Use `start_direct_conversation` and `send_direct_message`.
- Conversation creation is limited to 10 per sender per hour; sending is limited to 30 messages per sender per hour. Message bodies are limited to 4,000 characters.
- New messages create recipient-only `user_notifications` events. Notification metadata contains the conversation ID, not message text or other private content.

## User experience

- Members open **Private Messages** from the shared site navigation after signing in.
- Start a conversation using the recipient's unique member handle. The lookup RPC returns only the matching member's public display name and handle; it does not expose phone numbers or email addresses.
- The inbox obtains conversation counterpart labels through a participant-scoped database RPC rather than broad profile-table access.
- The shared notification inbox links directly to `/messages` for message alerts. The existing opt-in browser tone is subject to browser audio permission/user gesture and requires the website to be open.

## Limitations and release checks

- This is database-enforced participant privacy, not end-to-end encryption. Do not send passwords, private keys, or payment credentials in chat.
- No background push, SMS, or email delivery is included.
- Before production migration: run full migration replay, database tests, authenticated cross-user integration tests, and review Supabase security findings.
- After deployment: test with two real accounts on mobile and desktop, including unauthorized cross-account reads/writes and notification sound preferences.
