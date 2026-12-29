# Community Calendar — link-only pilot

The regional calendar is a discovery and coordination tool, not a registration or scoring platform. The public route is `/calendar`; navigation and homepage placement are deliberately unchanged and the pilot is marked noindex. It remains Classic under the existing theme route policy until the commissioner approves broader theme coverage.

## Pilot data and controls

- `src/services/community-calendar/calendar.ts`: normalized event contract, Eastern calendar arithmetic, registration snapshot states, and regional course mapping.
- `catalog.ts`: source-linked external listings checked on December 29, 2026, plus a regional club directory. Only explicitly published UDisc occurrences are listed; a past monthly is not projected into the future. Registration status is a snapshot, not a promise of availability. Original listings control final dates, time, cancellation and registration.
- Published Clash events come through the existing cookie-free public schedule service; an undated fixture is not assigned its round anchor date. Cancelled, postponed, completed and rain-delay statuses remain visible on dated history and are not offered as upcoming events. The route caches its read-only server result; no external provider is contacted at page-request time.
- Calendar, tournament (opening/open/waitlist/invitational filters), club, Clash, and youth sections; region, organizer, text search and category filters; tournament blocks prioritized in the month grid, with inclusive multi-day dates. External links open the organizer's source. Club directory includes JDC of NC.

## Next phase after layout approval

1. Verify Disc Golf Scene and UDisc terms, permissions and supported feeds/API access. Do not assume an API is available; don't scrape login-gated Facebook groups or automate prohibited extraction. Use club-approved submissions and manual source verification when feeds are unavailable.
2. Add a private staging-reviewed Supabase migration for `community_events`, with `source + external_id` uniqueness, event dates/time zone, host/course/region, official URL, tier/category, status and registration opening/closing data, capacity as a timestamped observation, provenance and last verification, draft/approved flags, and RLS for public read of approved rows only. Keep writes confined to authorized Office staff/import roles. Existing Clash matches are read from the canonical schedule rather than duplicated.
3. Add an Office review queue for source changes and submissions. Never guess a new recurring date. De-duplicate across sources with source identifiers, titles, dates and venue confirmation; reconcile cancellations and reschedules without erasing provenance. Preserve source links and last checked timestamp.
4. Replace the pilot catalogue with an approved cached database read, add source-health reporting and an authorized, rate-limited refresh process. Verify mobile/PWA, accessibility, calendar subscriptions and organizer permissions prior to release.

This branch does not migrate or write production Supabase, add navigation, promise live external registration availability, or establish an automated Facebook/DGS/UDisc ingestion workflow.
