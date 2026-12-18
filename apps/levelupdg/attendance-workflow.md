# Level Up attendance — implementation specification
Eight numbered event slots per season. Spring and fall are separate seasons; the event ID and slot stay fixed when a date or course changes.
 
## Office check-in
- Admin opens the active season and taps an event. Show its course/date, event number (e.g. 3 of 8), and checked-in count.
- Load the registered roster, searchable by player name. One tap marks present; second tap undoes. Unmarked means not checked in, not necessarily absent until event is finalized.
- Save each change to the private database, indicate saved/pending/error, retry failures without duplicating attendance. Allow a walk-in via private adult registration or a minimal player record for subsequent guardian follow-up.
- Close event when finished; allow authorized administrator to reopen/correct. Provide a season grid with player rows and exactly 8 event columns, count totals, and CSV export.
- Mobile-first large tap targets; no scores or parent login necessary at check-in. No public player directory.
 
## Data model (separate Level Up database)
Seasons (year, term, unique year/term); events (season ID, slot 1–8, actual date nullable, course, status scheduled/rescheduled/finalized, unique season/slot); players (opaque IDs); season registrations; attendance (unique event/player pair, present status, updated_at and updated_by); guardian contacts and permissions separately. Preserve original attendance sheet event labels and import provenance. Do not equate course date listings with attendance until reconciled.
 
All private data requires explicit Level Up admin authorization and RLS, including API access; never reuse Clash credentials or assume a Clash account is authorized. Public pages consume approved aggregate figures only. No real roster or private CSV in Git. Import in dry-run with identity resolution and per-event count checks. No database is provisioned by this document.
