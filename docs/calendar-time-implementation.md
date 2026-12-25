# Calendar & Time — implementation foundation

## Product decision

Calendar is a shared platform module inside Rwanda AI Sales Agency. Both administrators and customers participate:
- Administrators manage appointments, internal tasks, availability and reminders.
- Customers submit appointment requests and choose from published availability.
- A customer request is **pending** until an authorized administrator confirms it. Never imply that a slot is booked before confirmation.

## Time handling

- Display timezone: `Africa/Kigali` (UTC+02:00).
- Persist appointment instants as timezone-aware UTC timestamps (`timestamptz`).
- Store the selected IANA timezone on each booking for audit/display.
- Render local dates/times with `Intl.DateTimeFormat`; do not assume the browser timezone is Kigali.
- Validate start < end, reject past slots, and prevent overlapping confirmed appointments within the same resource/owner.

## Roles and workflow

1. Public customer submits name, contact, service, preferred start/end and optional note.
2. Server validates input, rate-limits by IP/contact, and records a pending request.
3. Admin receives an in-app notification and reviews the request.
4. Admin confirms, proposes another time, or declines. Every status transition is audited.
5. Customer receives confirmation only after the server commits the approved status. Notification delivery must be retryable and must not change booking state.

## Data model proposal (not applied)

- `calendar_events`: id, owner_user_id, created_by, customer_name, customer_email, customer_phone, title, description, starts_at, ends_at, timezone, status (pending/confirmed/reschedule_requested/cancelled/completed), visibility, source, created_at, updated_at.
- `calendar_event_audit`: id, event_id, actor_user_id, action, previous_status, new_status, metadata, created_at.
- `calendar_availability`: id, owner_user_id, weekday, start_local_time, end_local_time, timezone, active, created_at, updated_at.

Before applying a migration, reconcile Supabase migration history and inspect the actual production schema. Add indexes for starts_at/status/owner, enable RLS on every exposed table, and keep privileged transitions in server-side functions with explicit `auth.uid()` and admin-role checks. Never trust client-provided role metadata.

## UI scope

- Responsive month, week and day views.
- Agenda list optimized for mobile.
- Create/edit internal tasks and appointments.
- Public appointment-request page that only exposes available slots.
- Admin approval queue, reschedule/decline actions and audit history.
- Kigali clock and timezone label.
- In-app reminders with deduplication and delivery status.

## Security and correctness gates

- Public users can create requests but cannot read other customers' bookings.
- Customers can read only their own booking using verified identity.
- Only authorized admins can confirm, reschedule, cancel or mark completed.
- Enforce server-side availability and overlap checks inside a transaction.
- Rate-limit public booking and validate/normalize contact fields.
- Escape user text; do not render booking notes as HTML.
- Add tests for timezone boundaries, daylight-saving-independent Kigali behavior, overlap races, authorization, rate limits and duplicate notifications.
- Do not send WhatsApp/SMS or create paid provider resources until the provider and cost are explicitly configured.

## Delivery sequence

1. Reconcile migration history and verify schema/RLS policies.
2. Implement migration and server functions on a non-production branch.
3. Build admin calendar and approval queue.
4. Build public booking request/availability UI.
5. Add notifications, audit log and tests.
6. Deploy only after CI, security review and explicit production deployment approval.

## Current limitation

This PR documents the approved product behavior only. It does not create database tables, send notifications, or claim the calendar is live. Those require schema reconciliation and tested server-side implementation.
