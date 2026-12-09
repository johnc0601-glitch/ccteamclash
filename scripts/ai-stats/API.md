# Phase 3: versioned Stats API (disabled)

## Routes

Base: /api/stats/v1. GET only. The directory lists all available resources, filter fields, record counts, current revision and generation timestamp. Each resource returns its records, total, offset, limit, next_offset and the same revision. No arbitrary SQL, private source tables, or writes.

- /api/stats/v1/players?q=smith
- /api/stats/v1/schedule?season_id=SEASON_ID
- /api/stats/v1/contests?match_id=MATCH_ID&format=Singles
- /api/stats/v1/contest_players?player_id=PLAYER_ID
- /api/stats/v1/history?season_id=SEASON_ID&player_id=PLAYER_ID
- /api/stats/v1/ci_facts?player_id=PLAYER_ID
- /api/stats/v1/historical_ci_facts?player_id=PLAYER_ID
- /api/stats/v1/season_ci?season_id=SEASON_ID

The full directory also exposes teams, seasons, courses, results, structural_points, historical_matches and season_rollovers. Resource and filter names are explicit. Filters are exact matches except q (case-insensitive name substring); combine with AND. Use schedule, contests and contest_players join keys for current-season analysis and historical_matches/history for prior seasons. Direct season filtering is only supported where the directory declares season_id. Standings and rules are not yet separate API resources; do not invent tie-breakers or historical rule versions.

## Pages and downloads

Default page size 100, maximum 500. Follow next_offset using the revision returned by the first page. For offset > 0, revision is required. A changed revision returns HTTP 409; restart from page 1. Each page can be downloaded with download=1. This is a paginated JSON download, NOT an unlimited full-season archive or CSV. A 1.5 MB response cap protects the runtime. If needed, reduce the page size.

## Deployment and verification

Do NOT enable on production. Staging prerequisites in SYNC.md remain outstanding. Install private-sync.sql, run its tests, then snapshot-reader.sql and snapshot-reader.test.sql. The reader's only privilege elevation is to read the fixed singleton snapshot in the unexposed schema. EXECUTE is revoked from public, anon and authenticated, and granted only to the existing server-only service_role. No generic SQL input or source-table queries are permitted. Inspect grants, owner and advisors before deployment.

The route requires AI_STATS_API_ENABLED=true AND the independent private snapshot_state.api_enabled=true. Both should remain off until public field review, reconciliation, staging tests, and traffic limits are complete. The server uses the existing protected Supabase admin client. Never expose its credential. No new dependencies or paid AI API.

Run parser tests with:
    node --loader ./scripts/ts-paths-loader.mjs --test src/services/aiStats/StatsRequest.test.ts

Run a Next build, and test 404 while disabled, successful pages in staging, invalid filters, revision conflict, and no private fields. SQL reader filter/pagination expressions were exercised read-only against production data (historical season returned 1500 rows, two pages of 100, teams 8 with 3 returned, unmatched name 0). These checks did not install the RPC or invoke the web route.

Successful responses have a 60-second shared cache lifetime; errors are not cached. A shutdown or privacy withdrawal requires purging cached responses as well as disabling both switches; already downloaded records cannot be recalled. No rate limiter, global usage cap, or gateway telemetry is active yet. Before enabling public access, verify cost allowances, implement traffic controls, and test cache behavior. Do not assume cache alone prevents abuse.

Keep StatsRequest.ts and snapshot-reader.sql resource definitions aligned. A future MCP adapter should call this same bounded interface, not use Supabase directly.
