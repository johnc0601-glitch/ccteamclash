# Potluck inventory v2

The hosting team shares per-match pledges. One attendee can bring up to 12 items; each has a category, description and optional free-text quantity (e.g. "2 trays" or "24 bottles"). Counts distinguish people contributing, items pledged, None and unanswered; only active home-team Yes responses are eligible for the menu. Both teams' aggregate Yes counts are displayed for planning; those counts are not a roster lock or a meal RSVP.

The home captain or commissioner may adjust an attending home player's contribution (including None and unanswered) and maintain up to 20 still-needed lines. Needed items are a manually maintained checklist, not automatically matched against pledges. Management writes do not touch attendance, availability or official rosters. Ordinary hosting teammates see contributor names but not names of None/unanswered; opponents/public do not see the inventory. The existing Friday noon attendance and Friday 3 PM roster lock are unchanged.

## Installation and verification

1. Apply `supabase/release/candidate_potluck_inventory.sql` only where the existing preparation and league release controls are installed. It is an atomic additive candidate (no gate activation). Existing single-item rows are backfilled and legacy RPCs remain compatible. Install database changes before deploying the v2 application.
2. Run `supabase/tests/potluck_inventory.test.sql` on staging only; it creates synthetic accounts and fixtures inside a rolled-back transaction and expects the pilot and league release to start disabled. It verifies role boundaries, captain actions, both old and new RPCs, quantities, post-noon updates and cleanup.
3. Run focused tests: `node --loader ./scripts/ts-paths-loader.mjs --test src/domain/match-roster/{PotluckMenu,PotluckInventory,MatchdayPreparation,PreparationServerPolicy}.test.ts src/services/home/HomeTeamActions.test.ts` and TypeScript.
4. Before enabling league-wide release, verify signed-in staging website and PWA with a synthetic home player, home captain, away player and commissioner. Check mobile forms, submit/reload, multiple quantities, print, cancellation, post-noon edits and that no real attendance records change. Do not activate the release automatically.
