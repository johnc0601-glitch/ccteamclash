# Community Calendar — January–March pilot

Schedule view links: /schedule (existing Clash schedule), /calendar, /calendar/tournaments. Existing navigation and match logic unchanged. Calendar routes noindex and Classic-only. Calendar includes only explicitly published dates overlapping Jan 1–Mar 31 2027.

## Maintenance
Commissioner Office → Community Calendar. Confirm the original source, edit details, set registration and cancellation/postponement status, and tick the explicit verification box to record today's Eastern date. Editing without confirmation invalidates the previous check. Rescheduling records the former date; completed/past events leave upcoming lists. Flag checks after 1 day inside 7 days, 3 days inside 30 days, 7 days otherwise. On/after a recorded registration opening, do not assume registration is open. Stale availability becomes Check registration. Original source remains authoritative. Add only confirmed occurrences and source links, never project monthlies.

Database: migration creates community_calendar_events as a persistent overlay on baseline catalogue. IDs match existing catalogue records for changes or manual UUIDs for new events. Approved commissioner-only insert/update, no public write and no delete. All stored fields are public event facts; do not store attendee data. Public read uses cookie-free client. Failure hides community listings instead of reviving potentially cancelled baseline events. Clash dates remain canonical and separate. Editing in preview is permitted only against the established staging project. Production migration and release require approval.

No newsletter, subscription, automated scraping or new membership system. UDisc/Disc Golf Scene data access permission is not established; maintain source-linked manual listings with organizers. Pilot is not comprehensive. Revisit standalone website after finals.

## Club colors
Weekly leagues, doubles, monthlies and other club events use the same stable organizer color. Known UDisc and club-name aliases resolve to the same ID; course location does not imply club ownership. Calendar legend lists only the colors present in the displayed month grid. Tournament blocks remain a distinctive rust rectangle regardless of host; event details show the organizer color. Unassigned organizers are neutral gray until explicitly mapped. Palette and aliases are in groups.ts; selecting a club/host matches all aliases. No changes to source data, scheduling, event maintenance or registration.

Team Clash matchdays share the prominent block treatment with tournaments, using blue rather than rust. Multiple Clash fixtures on a single date are combined in one blue count block; tapping the date lists all individual fixtures. They do not also contribute to club-dot totals and remain separate from the public tournament-registration list.
