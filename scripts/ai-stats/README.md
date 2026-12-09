# AI Stats Gateway: phase 1 (offline only)

This branch adds an offline, read-only export. It does not create a public route, add a database migration, install dependencies, or publish any data. Do not merge or expose the output until staging, field-level privacy review and validation are complete.

## Run against staging

Use a dedicated PostgreSQL login with SELECT access restricted to the exact source columns in public-dataset.sql, no mutation rights, and no access to private account/attendance/roster data. Configure a libpq service named e.g. cctc-stats-staging with SSL verification and keep credentials in a protected password file or secret manager. Do not put secrets in Git. Requires Node.js and psql; no paid AI API.

    node --test scripts/ai-stats/export.test.mjs
    PGSERVICE=cctc-stats-staging node scripts/ai-stats/export.mjs /absolute/private/output/dataset.json

The generator uses a read-only transaction, query timeout, deterministic ordering, SHA-256 revision, validation, and atomic replacement of a private output file. Failed exports leave the previous snapshot intact. No output is written into the repository. Review the dataset manually before any publication. The generated_at timestamp is the export time, not a guarantee that a source row was recently updated.

## Data contracts

- schedule includes published rounds; schedule status is not evidence of a completed match. Join results by match_id. Only Published results enter the current contest and structural-point exports; the current CI facts additionally require the publication ledger.
- Current contests are one row per contest, with participants in contest_players. Count a doubles result once per contest for team analysis, not once per participant. Player records are intentionally per participant. Structural_points records are awarded separately; do not add them again to the official final scores.
- Historical history is one row per player's recorded matchup, not one row per contest. Use the historical CI fact contest_id where validated for contest-level grouping, and historical_team_match_id for team totals. Do not simply sum historical player rows for team wins. Home/away is usable only when home_away_validated is true; preserve unknown/neutral venue.
- CI facts contain per-player changes and algorithm version. Do not equate expected points with actual scores. Use the stored season rollover/seed and archived season ratings rather than carrying the rating forward unchanged across seasons. Historical facts are not to be combined with current facts as if they had identical rules.
- The historical team match season ID mapping is based on existing canonical historical season names and must be checked when importing another season. Historical corrections and special playoff adjustments in website services still require reconciliation before public release.
- Player metadata is limited to active players or players with published matchup history. Private profiles, account identifiers, emails, attendance, potluck, locked rosters, predictions, source JSON, internal notes, claims, audit logs and other projects are excluded. The proposed player field set (including gender and ratings) needs final public-profile and youth-data review before bulk publication.
- No arbitrary SQL input is accepted. IDs are join keys, not authorization tokens.

## Next phases

1. Provision least-privilege staging export login; run generator end-to-end and tests, compare official standings, match totals and CI with existing website services; reconcile special historical adjustments.
2. Set up revisioned private snapshots, atomic manifest switching, refresh on finalized/corrected results and schedule/rating changes; add periodic reconciliation and last-good fallback.
3. Add disabled-by-default versioned read-only API and dataset download using the published snapshot only. Validate filters, page size, response limits and cache keys. No raw DB connection from public handlers.
4. Add MCP tools backed by same snapshot, test external clients, add commissioner access switch and global traffic limits. Verify hosting allowances before activation.
5. Add public documentation, data dictionary, versioned rules and AI Stats Center; verify no private data leaks and rollout from staging only after approval.
