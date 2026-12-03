# Production release scope and migration ledger — 2026-12-03

Status: **Code-only merge scope approved by commissioner on December 3; activation not approved.** Free Agency hardening is explicitly excluded from the initial release. Existing production Free Agency remains unchanged. Authenticated staging testing will follow the main merge, before activation. Production is prepared with features off. Do not run a blanket Supabase migration push: production and staging have different migration histories. Never mark a migration applied merely to silence drift.

## New integration migrations (all 17 reviewed for disposition)

| Integration migration | Production disposition |
|---|---|
| 20261202174000_matchday_preparation_pilot | Covered by production_matchday_preparation_compatibility; existing deadlines retained |
| 20261202182000_matchday_preparation_rpc_hardening | Covered by same production patch |
| 20261202190000_notification_pilot_access | Deferred; push off |
| 20261202193000_notification_pilot_isolation | Deferred; push off |
| 20261202200000_pilot_friday_attendance_reminder | Deferred; new push reminders off |
| 20261202203000_clubhouse_organization_pilot | Covered by production_clubhouse_organization_compatibility |
| 20261202210000_league_wide_app_release | Preparation/Clubhouse subset covered by production_league_release_controls; notification portion deferred |
| 20261202233000_clubhouse_notification_delivery | Deferred |
| 20261203014000_published_result_notifications | Deferred |
| 20261203090000_push_device_delivery_revalidation | Deferred; no dispatcher rollout |
| 20261203140000_captain_rpc_access_hardening | Reminder portion covered; roster pickup relocation not installed; preserve existing implementation |
| 20261203150000_account_and_rating_rpc_hardening | Not installed: incompatible shared Auth retention and obsolete staging CI signatures. Preserve production account/CI implementations |
| 20261203153000_registration_rpc_hardening | Submit/cancel subset covered; team-change and both Free Agency overloads unchanged |
| 20261203160000_commissioner_routing_hardening | Covered by production_commissioner_routing_hardening |
| 20261203163000_restore_safe_player_setup | Covered by production_registration_compatibility |
| 20261203170000_captain_application_review_hardening | Covered by production_captain_application_review_hardening; legacy overloads unchanged |
| 20261203173000_captain_free_agency_access | **DEFERRED BY COMMISSIONER; not installed.** Excluded from release migration path; original regression remains blocked and preserved on integration branch. Independent testing required before any future installation. |

## Actual production ledger entries (verified)

| Version | Name |
|---|---|
| 20261203172151 | production_registration_compatibility |
| 20261203172413 | production_matchday_preparation_compatibility |
| 20261203172942 | production_clubhouse_organization_compatibility |
| 20261203173213 | production_commissioner_routing_hardening |
| 20261203173337 | production_captain_application_review_hardening |
| 20261203173600 | production_captain_reminder_hardening |
| 20261203173629 | production_league_release_controls |
| 20261203173929 | production_ordinary_registration_hardening |

Corresponding reviewed SQL is under supabase/release/. Do not reapply it. Preserve exact recorded production history.

## Remaining release gates

- [x] Commissioner explicitly approved deferral of Free Agency changes. Exclude all 17 staging-only migrations from release branch; original integration branch remains intact and regression remains unverified.
- [ ] After code-only main merge, verify two dedicated staging accounts, execute authenticated browser workflow, preserve actual results. Required before activation.
- [ ] Review existing legacy registration and deletion semantics and document any accepted limitations.
- [x] Reviewed repository GitHub workflows: no migration or deployment command found. Release tree excludes all 17 new staging migration files. External deployment configuration was not inspected; no Vercel operation authorized. Do not activate flags or run blanket migration pushes.
- [ ] Recheck current branch and main SHA, latest required CI results and production read-only readiness query.
- [ ] Separate explicit go-live decision; no switch insertion or new push delivery in the merge preparation.

The catalog readiness query passed 64/64 on December 3; this does not establish authenticated behavior. Existing discussion content is retained. Social enhancements, new notifications and new account deletion remain deferred.

## Release branch isolation

The reviewed release branch is based on integration commit `60a3dfae7930c1eee7696635e295b42c43873d55`. Its final tree excludes the 17 added staging SQL migrations (not historical main migrations), leaving the eight already-installed production candidates and verification records under `supabase/release/`. The original branch retains every migration and regression test. No new schema migration is to be run from the release. Keep app-launch and push flags off; production release singleton stays empty. The Free Agency test is not passed or waived for future Free Agency installation.
