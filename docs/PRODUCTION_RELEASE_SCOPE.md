# Production release scope and migration ledger — 2026-12-03

Status: **NOT CLEARED FOR MERGE OR ACTIVATION.** This is a proposed narrow release for review, not approval to waive an unverified regression. Production is prepared with features off. Do not run a blanket Supabase migration push: production and staging have different migration histories. Never mark a migration applied merely to silence drift.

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
| 20261203173000_captain_free_agency_access | **BLOCKED, not installed.** Preserve original regression and migration. Requires successful independent review/testing or explicit reviewed scope exclusion; no bypass |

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

- [ ] Explicit independent review of the unverified Free Agency changes or reviewed exclusion from release; preserve existing functionality and regression gate.
- [ ] Verify two dedicated staging accounts, execute authenticated browser workflow, preserve actual results.
- [ ] Review existing legacy registration and deletion semantics and document any accepted limitations.
- [ ] Confirm no deployment integration will automatically replay staging SQL or activate features on main merge. No Vercel operation authorized.
- [ ] Recheck current branch and main SHA, latest required CI results and production read-only readiness query.
- [ ] Separate explicit go-live decision; no switch insertion or new push delivery in the merge preparation.

The catalog readiness query passed 64/64 on December 3; this does not establish authenticated behavior. Existing discussion content is retained. Social enhancements, new notifications and new account deletion remain deferred.
