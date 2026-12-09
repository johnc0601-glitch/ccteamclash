# Phase 2: private snapshot synchronization

## Design

Reconcile the complete allowlisted dataset in a single PostgreSQL statement, then validate and hash it. The existing Supabase Cron scheduler can invoke the refresh every 30 minutes. No AI calls, HTTP calls, additional storage vendor, changes to match publication transactions, or per-user database queries are required. A scheduled reconciliation covers changes from the Office, direct corrections, historical imports, rating replays, and schedule adjustments. This is eventual synchronization, not an immediate publication hook. A manual refresh can be performed after a finalized match. Keep it private until the public API is approved.

The owner-only schema stores at most two complete revisions (current and previous). Identical data does not replace the current revision. Refresh is serialized by a transaction-level advisory lock. Validation failures roll back changes and preserve the last successful private snapshot. Cron records failures in its job run history. No scheduler is installed automatically.

The current source export was approximately 4.77 MB in JSON text before compression. Benchmark actual refresh duration, database storage, and resource usage in staging. A full export is deliberate at this scale; increase interval or implement incremental dirty tracking only if measured cost justifies the complexity.

## Staging prerequisites

Staging currently lacks public.clash_season_rollovers and historical_player_matchups.player_side and home_away_validated. It also lacks launch_rounds.reporting_closed (not needed for this export). Bring staging up to the current schema using existing approved migrations; do not invent missing historical values. Reconcile staging fixture coverage before enabling the scheduler. Review historical adjustments, youth/public player fields, and all exported columns before exposing any snapshot.

Run private-sync.sql on staging only after prerequisites are satisfied. Installation is transactional, disabled by default, and grants no access to anon, authenticated or service_role. Keep ai_stats_private out of API exposed schemas.

    psql -X -v ON_ERROR_STOP=1 -f scripts/ai-stats/private-sync.sql
    psql -X -v ON_ERROR_STOP=1 -f scripts/ai-stats/private-sync.test.sql

Run with the authorized database owner against the intended staging project, never a public connection. Review any other role grants and database security advisors. The private synchronization owner is not a public API identity.

## Enable only after staging validation

Use the owner with pg_cron already available. The following are manual commands, NOT executed by the install:

    select ai_stats_private.refresh_snapshot(true);
    update ai_stats_private.snapshot_state set enabled=true where singleton;
    select cron.schedule('cctc-ai-stats-private-refresh','*/30 * * * *',
      'set statement_timeout = ''60s''; select ai_stats_private.refresh_snapshot(false);');

Check job status and last successful snapshot via cron.job_run_details and the private state metadata (never log the data). A normal run returns refreshed, unchanged, busy, or disabled. Inspect the current/previous revisions and timestamps:

    select enabled,current_revision,current_generated_at,previous_revision,last_checked_at
      from ai_stats_private.snapshot_state where singleton;

Stop the scheduler without deleting the last-good snapshot:

    update ai_stats_private.snapshot_state set enabled=false where singleton;
    select cron.unschedule('cctc-ai-stats-private-refresh');

Only after public API development and privacy approval should a narrowly scoped server-side snapshot-reader be added. Do not grant generic schema or raw source access to external AIs. Do not serve the previous snapshot automatically when a privacy withdrawal requires removing data from both revisions.

## Validation so far

Read-only production SELECT verified all 29 relational checks in the committed validator against the existing dataset. Injected duplicate CI and orphaned match references in temporary query expressions were rejected; no source data was altered. SQL function installation, cron execution, role isolation, timeout behavior, and last-good snapshot persistence remain staging tests, not verified deployments.

The embedded extract is copied from public-dataset.sql. Any future changes must update both; compare in review or generate the install SQL from the canonical export before release.
