# Unified app pilot: release checklist

**Scope:** `integration/unified-app-2026-12-02` only. No merge to main, production promotion, production migrations, production secrets, or live player notifications during development.

## Preview and staging

- Staging Supabase: `smnhoxujttckdvjsrhsz` (ccteamclash-staging).
- Production Supabase: `iwyssbrekhwkjnlagxzc` (never use for pilot writes).
- Vercel branch-specific preview variables: `NEXT_PUBLIC_APP_SURFACE=true`, staging URL and matching publishable key, explicit staging and production URL guards. Do not copy service-role credentials, cron secrets or Resend credentials from production.
- Keep `MATCHDAY_PREPARATION_PILOT=false` and `MATCHDAY_PUSH_PILOT=false` until the appropriate test phase. Keep the legacy test allowlist empty. League-wide release is the selected launch strategy.
- Preview must be access protected. Do not distribute an unrestricted bypass link. The preview app is labeled TEST PREVIEW and installs as Team Clash Test to distinguish it from the live app.
- For the initial smoke test, use an approved staging account and password sign-in. Do not email players or assume live credentials work in staging. Verify staging auth redirect settings before any email-link or OAuth test.
- Keep staging notification queue and push dispatch cron jobs disabled and push config disabled. Do not use production VAPID keys or existing live subscriptions.

## Device smoke test (Android Chrome and iPhone Safari)

1. Open the protected app preview; verify Home, Team, Matchday, League and Me tabs, active tab state, safe-area spacing and browser back navigation.
2. Sign in using a staging test account. Check that team information and own statistics are correctly scoped. Sign out; verify private information is no longer visible.
3. Add the preview to the home screen on a test device; confirm correct launch origin and app icon. Check offline banner, offline navigation and recovery; offline saves must never claim success.
4. For synthetic staging accounts only, verify the league-wide release switch and matching staging database target without real player data. Test Yes defaults to both rounds, one round can be deselected, neither cannot be selected, and No clears food/rounds. Home food requires a category and item except None; away food is hidden. Confirm save/reload and changes before Friday noon Eastern; menu-only after noon does not alter roster availability.
5. Verify the shared menu totals count attending players only. Captain sees None/unanswered names, ordinary teammates see counts only; opponents/public see no private responses.
6. Test Friday 3 PM official lock, both saved roster manifests and the locked worksheet. Compare both teams, explicit Not Coming, season records, CI and assignment boxes. Print on US Letter; verify headings and section divider, no app navigation, no duplicated players and readable names. Print potluck separately.
7. Before real push delivery, verify dedicated staging keys and dispatch URL, allowlisted test recipient and no copied live subscription. Test opt-in, opt-out, Friday 9 AM Eastern scheduling, single delivery and notification deep link. Enable automatic jobs only after controlled delivery succeeds.

## Go/no-go

- Record the exact Git commit, Vercel preview ID, staging migration versions, test device/OS and test results.
- All database regression scripts should pass in rollback transactions; rerun the two credential-free surface compilation checks and app navigation/service worker tests. Full Next.js prerender requires league data: verify the full runtime build on a protected staging-backed Vercel preview of the exact commit. A compile-only CI result does not prove runtime readiness.
- No public release until the commissioner approves league-wide launch after staging, security and device checks. No single-team pilot is required.
- Stop testing by disabling environment switches, release/allowlist and delivery configuration in coordinated order, keeping queue/dispatch jobs disabled. Do not delete player records to roll back.

## Staging migration ledger

Staging was updated through Supabase's migration API, which assigned these recorded versions. The repository uses the filenames below. This mapping documents already-applied changes; it is **not** an instruction to apply them a second time.

| Repository migration | Staging recorded version |
| --- | --- |
| 20261202174000_matchday_preparation_pilot.sql | 20261202181748 |
| 20261202182000_matchday_preparation_rpc_hardening.sql | 20261202181911 |
| 20261202190000_notification_pilot_access.sql | 20261202183427 |
| 20261202193000_notification_pilot_isolation.sql | 20261202183631 |
| 20261202200000_pilot_friday_attendance_reminder.sql | 20261202184500 |
| 20261202203000_clubhouse_organization_pilot.sql | 20261202223037 |
| 20261202210000_league_wide_app_release.sql | 20261202224128 |
| 20261202233000_clubhouse_notification_delivery.sql | 20261203013003 |
| 20261203014000_published_result_notifications.sql | 20261203013509 |
| 20261203090000_push_device_delivery_revalidation.sql | 20261203135340 |
| 20261203140000_captain_rpc_access_hardening.sql | 20261203135944 |
| 20261203150000_account_and_rating_rpc_hardening.sql | 20261203142922 |
| 20261203153000_registration_rpc_hardening.sql | 20261203143242 |
| 20261203160000_commissioner_routing_hardening.sql | 20261203143517 |
| 20261203163000_restore_safe_player_setup.sql | 20261203145436 |
| 20261203170000_captain_application_review_hardening.sql | 20261203150756 |

Before running a future CLI migration push, compare the installed schema and migration statements against the branch files and reconcile the staging-only ledger under review. Do not blindly rerun these migrations or repair production history. The staging allowlist, push configuration and dispatch jobs remain disabled; the notification isolation switch is configured separately from the migration history.

## Clubhouse organization pilot

- Keep `CLUBHOUSE_ORGANIZATION_PILOT` unset or false until explicitly enabling the private pilot. The app surface, isolated database URL, configured team list and database allowlist must all agree. The existing website discussion feed is unchanged.
- Captain announcements are pinned by default; captains can unpin, repin or archive. A commissioner reviewing another team's Clubhouse is read-only.
- Polls support 2–6 distinct options, one vote per active team player, vote changes until the Eastern-time deadline (end of the selected date, within 90 days), and captain early closure. Results are hidden until the viewer has voted or voting closes. Named polls show voter names with results; anonymous polls never return other voters' names or raw ballot rows to clients. Small-group totals can still permit inference. New captain announcements and polls now queue opt-in team notifications; actual device delivery remains unverified.
- Run `supabase/tests/clubhouse_organization_pilot.test.sql` against staging in a rollback transaction. It passed against the installed schema with no synthetic records left behind. Verify the captain and player mobile forms and poll result presentation using synthetic staging accounts.

## League-wide launch (supersedes single-team pilot)

The commissioner has elected to release to the league directly; no single-team selection is needed. Existing private membership and captain-role checks remain in force. Keep release disabled until explicit approval and both surface builds are ready. A new database singleton in `private.launch_app_release` makes every team in the current active published season eligible, without seeding a team list. Set `TEAM_CLASH_APP_LAUNCH=true` and `TEAM_CLASH_APP_LAUNCH_SUPABASE_URL` to the exact approved database URL on **both** surfaces only at release; website players must be routed to the validated preparation form too. Existing test-only pilot flags remain off. Push remains separate (`TEAM_CLASH_PUSH_LAUNCH=true` only after delivery verification); no notifications are sent as part of this release preparation. Before activation, verify normal website attendance, captain corrections, and both app/website links. Do not activate the database singleton before compatible code is available on both surfaces. Rollback first disables writes and delivery; coordinate switch removal with code rollback because privacy policies depend on the release mode.

The release migration has been installed on staging only. League-wide release, legacy test allowlist and push delivery are all disabled; staging rollback tests for release, preparation, notification access and Friday reminders passed against the installed schema. For the upcoming release, use the league-wide mode rather than selecting a pilot team.

### Team update notifications

- Announcement and poll insertion queues a generic message for active approved members of the same season/team with an enabled subscription and the existing `captain_announcements` preference explicitly enabled. Authors are excluded; votes and message content are never included in the payload. Poll alerts expire at the earlier of two days and closing.
- The service-role-only claim endpoint checks global delivery enablement and revalidates queued team alerts against current membership, preference, source status and unanswered polls before handing them to the dispatcher. This does not eliminate changes occurring after a dispatcher has claimed an item.
- Staging migration installed; `supabase/tests/clubhouse_notification_delivery.test.sql` passed against the installed schema in a rollback transaction. No synthetic data persists. Delivery configuration, release and cron remain disabled. No device notification has been sent or verified. Verify the existing dispatcher consumes the claim RPC and uses these source types before enabling delivery; published result/CI queue integration is now implemented as described below.

### Published results and CI alerts

- The existing scheduled queue checks newly published results and CI publications in a 30-minute lookback. It only queues for active approved players of participating teams with the results/CI preference explicitly enabled and an enabled device. One alert per profile and Matchday, including late CI publication; no draft or historical catch-up broadcast. The queue is outside the atomic result/CI finalization transaction. Players open Matchday to see official scores and available CI movement; the alert never asserts that a particular player's CI changed.
- The claim function rechecks current membership, preference, publication, expiry and enabled delivery. Friday attendance reminders now exclude postponed matches and recheck attendance, match status and noon deadline before claim in the new release mode.
- Staging migration installed, all four notification regression scripts passed in rollback tests with the new schema, and the late-CI test passed on installed staging. The deployed staging dispatcher was inspected: it calls the claim RPC and supports generic payloads/deep links. A race after claim and before actual delivery remains; test actual devices and harden dispatcher subscription revalidation before release. The 30-minute scheduler lookback intentionally means longer outages do not send stale results. No notifications or deployment operations performed; delivery and jobs remain disabled.

### Legacy attendance transition safeguards

Matchday and Clubhouse must not display or execute the old direct attendance form when the database indicates private preparation, or when the aggregate read fails. A missing aggregate RPC only falls back on pre-release installations; an explicit legacy match remains compatible. Existing captain/commissioner management actions are unchanged. All three old self-service submission actions recheck the database mode before accepting a write. Stale links redirect to the preparation screen instead of bypassing round or potluck validation. Test both website and app with the release switch enabled on staging before activation.

### Device-specific sign-out

Sign-out attempts to remove the current browser's push endpoint under the authenticated owner's RLS and revoke the browser subscription locally. Other devices and account-wide alert preferences are not modified. Removal remains available when the release gate is off or a player is no longer rostered. If neither cleanup succeeds, sign-out still proceeds with a visible warning; a provider or dispatcher may have an already-in-flight notification. Account switching never transfers an endpoint owned by another profile. Test sign-out, switch accounts, re-enable alerts, and sign-out on a second device during the controlled device checks.

### Dispatcher pre-delivery revalidation

The previously deployed dispatcher source is now version-controlled in `supabase/functions/team-clash-push-dispatch/index.ts`. The new service-role-only eligibility RPC checks the exact outbox lease, current opt-in, membership/publication state, delivery switch and exact active subscription immediately before each push. It never re-enables a revoked subscription and avoids storing raw provider error text. Claim completion/release is scoped to the exact lease. The SQL regression passed before and after installation on staging. Release, delivery and jobs remain disabled, no queued alerts, subscriptions or test profiles persist, and anon/authenticated callers lack execute permission. No new related advisor finding. The Edge Function is NOT deployed by this commit, so the existing dispatcher remains unchanged until explicit controlled deployment. A provider request already in flight cannot be recalled. No real notifications were sent.

### Legacy captain RPC security review

The two captain-only RPCs now expose security-invoker wrappers over private implementations. Anonymous access is revoked; reminder authorization checks the active published season, participating captain team, match publication/status, player attendance deadline, no published result, and non-deleted profile. The five-minute cooldown and five-send daily cap remain, keyed to the Eastern calendar date. Synthetic rollback tests passed before and after staging installation. Security advisor anonymous security-definer findings fell from one to zero, and authenticated security-definer findings from 30 to 28. The remaining authenticated functions require individual authorization review; these warnings are not proof of exploitable access. The private tables without policies intentionally deny direct access. The legacy pg_net extension location and leaked-password-protection setting remain for separate review. No emails or push notifications were sent, no production changes, and dispatcher deployment is still pending.

### Account deletion and CI authorization

Installed on staging only: repository migration `20261203150000_account_and_rating_rpc_hardening.sql`, staging version `20261203142922`. Account self-deletion requires the exact non-null DELETE confirmation; both deletion paths serialize against concurrent deletion and remove that account's push subscriptions. Player history is retained through the existing anonymization procedure. Commissioner checks reject deleted profiles; CI event finalization and correction retain their existing calculations and validation, with authenticated invoker entrypoints over private role-checked functions. Synthetic rollback regression passed before and after installation: guest, player and captain denials; authorized commissioner validation; null/wrong confirmation denial; successful synthetic self-deletion preserving the player record and removing device subscriptions. Release, push and jobs stay disabled. Actual concurrent deletion and complete rating rebuild are not exercised by this test.

### Registration and player identity

Staging installation `20261203143242` corresponds to repository migration `20261203153000_registration_rpc_hardening.sql`. The existing registration and application RPC signatures are retained behind authenticated invoker wrappers. Explicit null validation, non-deleted profile requirements and open-current-season/enrolled-active-team validation for requested-team changes are enforced. Cancelling one's own pending application remains possible when registration closes. Account-only Free Agency and existing per-profile/season deduplication are retained. Synthetic rollback tests passed before and after installation; 19 signed-in security-definer warnings remain (previously 24), no anonymous findings. The original website's new-player name check now uses the existing paginated reader and fails closed on missing profile or failed lookup; this is an application-level check, not a concurrency-safe database uniqueness guarantee.

Release blocker: `complete_launch_player_setup(boolean,text)`, which the account action calls, is absent on staging as verified through the function catalog. The equivalent existing player-setup behavior needs reconciliation from canonical migration history before direct team registration and returning-player linking can be signed off. Do not fabricate a replacement or automatically link existing players by name. Free Agency's account-only pathway was independently verified. Staging push, release and scheduled delivery remain off; synthetic test accounts were rolled back.

### Commissioner routing authorization

Repository migration `20261203160000_commissioner_routing_hardening.sql` is installed on staging as `20261203143517`. Both commissioner routing RPCs retain the original business rules, now behind authenticated invoker entrypoints, rejecting deleted actors, missing registration inputs and deleted target accounts. Synthetic tests passed before and after installation: anonymous/player/captain denial, linked account rejection in unclaimed workflow, mismatched division rejection, successful commissioner assignment, idempotent repetition, prevention of transferring an active member via the unclaimed-player workflow, and directory synchronization. No actual transfer, match roster or rating data changed. Sequential registered-player routing and receiving-captain approval now pass the dedicated staging rollback regression; concurrent transfer tests remain outstanding. Release and delivery are off, no synthetic records remain. The missing player-setup RPC is addressed by the versioned replacement described below.

### Player setup reconciliation

The old `complete_launch_player_setup(boolean,text)` call could not be recovered from the checked-in migration history or staging catalog. Its unversioned implementation is not overwritten or assumed to be safe. A new versioned, authenticated `request_launch_player_setup` RPC reuses existing player/profile/claim tables and commissioner Office review. A verified first-time account can create one new unrostered player identity (approved profile, unknown division, no inherited team or historical results); the existing captain season-approval process remains mandatory. Returning players request a claim instead of automatically linking an unclaimed historical player, consistent with the original AUTH_MODEL claim-review policy. The commissioner claim approval action is transactional, checks identity conflicts, preserves the established name and rating, and sets played_before. The account screen shows pending claims and safely handles failed status reads. New names are checked in the database with case/space normalization and an advisory lock across concurrent self-setup requests; this is not a universal name uniqueness rule and does not cover concurrent independent commissioner imports. Free Agency still works without setup.

Repository migration `20261203163000_restore_safe_player_setup.sql` installed on staging as `20261203145436`. Rollback regression passed before/after installation, and the extended test verified first-time setup, repeat submissions, returning claim and commissioner approval, both direct team applications, both captain approvals, and preservation of the historical CI. Browser end-to-end signup/email confirmation and simultaneous request testing remain outstanding. No production schema or player data changed.

### Registered-player transfer regression

`supabase/tests/registered_player_transfer.test.sql` passed against staging with synthetic teams and accounts in the active season. It covers same-team routing, reuse of the existing application and membership, pending transfer and directory clearing, denial of the former captain, receiving captain approval, one active membership, cleared drop audit fields, and unchanged CI. No test accounts or teams persist. This is a sequential regression, not a simultaneous-request or browser test; the extended regression now compares eight complete synthetic rows (both official match roster manifests and players, a draft match result, a singles contest and both contest players) before and after routing/approval, with no differences. Published-result and rating-ledger integrity beyond the existing CI assertion are not independently tested here. No application logic or league rules changed.

### Captain application review hardening

Repository migration `20261203170000_captain_application_review_hardening.sql` installed on staging as `20261203150756`. A synthetic transfer test reproduced implicit approval on SQL NULL review status before installation. Explicit NULL/empty status denial and the full existing transfer/history regression passed after installation. Review now rejects deleted reviewer profiles and deleted or unlinked-auth applicant accounts. These deletion guards were inspected in the function definition but not separately exercised by the regression. Public RPC remains signature-compatible behind an authenticated invoker wrapper and private role-checked implementation; both deny anonymous execute. No production changes or notifications. Simultaneous request testing remains outstanding.

### Free Agency claim and directory guard (not installed)

Branch migration `20261203173000_captain_free_agency_access.sql` preserves existing public signatures, captain/commissioner permissions, contact fields and the application row lock. It adds active-account guards for reviewers and applicants, including stale claims against rejected accounts. The regression `supabase/tests/captain_free_agency_access.test.sql` covers account-only registration, unauthorized directory/claim access, stale rejected-profile claims, first claim wins and no automatic approval. Execution of that synthetic test was blocked by the staging tool; the migration is committed but NOT installed or runtime-verified. Do not release it until the regression runs successfully before/after the migration and the advisor/cleanup checks pass. True simultaneous claims remain untested.

## Release verification checkpoint — December 3, 2026

The league-wide release strategy remains unchanged. No single-team pilot, production changes, or notification delivery is authorized by this checkpoint.

- Commit `3f638627e7c29612a8b140fbbf93189dd0f70df4`: both GitHub Actions workflows completed successfully ([Unified app verification](https://github.com/johnc0601-glitch/ccteamclash/actions/runs/47146664779), [App integration verification](https://github.com/johnc0601-glitch/ccteamclash/actions/runs/47146664776)). Job steps explicitly show roster/preparation, navigation, service worker, Matchday, history/statistics, personal performance, home actions, shared reads, import/presentation, TypeScript, and separate credential-free website/app compilation passing. These are not live browser or database checks.
- Follow-up source tests at `79dac94f9077f1df0acc94bdfece187a30c03897`: league-wide participant access (including rejection of unrelated/inactive/suspended players), away food normalization, completed/cancelled/undated fixture write denial, exact winter noon and 3 PM Eastern boundaries, locked home menu-only edits preserving rounds, Yes round defaults, and trimmed contribution length. Verify the new tests in Actions before marking them passed.
- Registration and transfer: earlier staged rollback regressions verified first-time setup, historical claims and captain approval; exact browser signup/email confirmation and concurrent requests remain open. Do not assume current test runs repeat staging SQL regressions.
- Attendance/potluck: existing policy tests and earlier SQL rollback results are evidence; verify save/reload, server errors and blocked offline submission followed by reconnect using a synthetic home and away player on actual devices. Confirm the home-only shortcut remains visible after a contribution. Verify after-noon menu-only updates and a 3 PM roster lock without changing the official roster.
- Final Matchday: verify archived sections, read-only preview/roster, actual published score and CI integrity, including historical results after a player transfer. Existing draft-row preservation test does not cover the entire published rating ledger. Verify captain-only access, locked roster worksheet, both teams, Not Coming separation, and US Letter print. No TCWhiteboard replacement is required; verify external scoring links.
- Remaining database blocker: the uninstalled Free Agency guard and its blocked regression require resolution before including that migration in a release. Reconcile the staging migration ledger without blind replay. Review the older missing-player-setup note in light of the later replacement already tested on staging.
- Runtime/device blockers: protected staging-backed full build, real iPhone and Android login/install/navigation, cellular interruption and form save recovery, role/access checks and visual review. A source review or credential-free compile is not a substitute. Record the commit and device/OS used for each result.
- Push delivery is a separate release gate. Keep it disabled until dispatcher installation, opt-in/out, account switching, actual device delivery, Friday reminder timing and deep links are verified. Matchday opening and league story delivery are not independently verified.

### Staging read-only release gate verification — December 3, 2026

- The staging migration catalog confirms all sixteen entries in the ledger above by name and recorded version. The committed Free Agency access migration is absent. This reconciles the documented names/versions only, not SQL statement checksums or all older migration history; no migration was replayed or history repaired.
- Direct read-only counts: release singleton rows 0, legacy preparation allowlist teams 0, enabled push configurations 0, notification outbox rows 0, active cron jobs with notification/push names 0. RLS enabled on the release, preparation allowlist, notification isolation, push configuration and outbox tables. No database writes or configuration changes.
- Security advisors still show 16 authenticated security-definer RPC warnings, one public-schema pg_net extension warning and nine informational no-policy findings. No assumption that an advisor warning is a verified exploit; no claim that the database has passed every security check. Review remaining warnings and preserve intentional deny-by-default policies.
- Both workflows on `fcd0f7ef702c683e982184ecda23488b65960bfb` passed, including the newly extended preparation and deadline tests. Historical roster display correction `cd315b990f01b9583f1041d3e3eb2db1c87f1996`: unified verification passed; app integration was pending at this checkpoint.
- Outstanding: blocked Free Agency regression and uninstalled migration, full staging-backed runtime build, actual device smoke tests, and controlled push delivery. The blocked regression was not retried. Production remains untouched.

### Staging runtime and mobile browser verification — December 3, 2026

Release candidate `6dec3e997279ab0a161e54d29f8faee818008b63`: all three workflows completed successfully. [Staging runtime/mobile](https://github.com/johnc0601-glitch/ccteamclash/actions/runs/47153280177), [app integration](https://github.com/johnc0601-glitch/ccteamclash/actions/runs/47153280026), [unified verification](https://github.com/johnc0601-glitch/ccteamclash/actions/runs/47153281940).

- Full app and website builds using the exact staging Supabase origin and validated publishable key passed.
- All 24 guest-route checks passed: six routes per surface, each in Android Chromium and iPhone WebKit. Checks cover HTTP status, visible main content, route error boundary, document overflow, uncaught browser errors, app navigation presence and tap-target heights. Website home carousel gutter correction resolved the original six-pixel overflow.
- No authenticated test account was used. These are guest browser simulations, not sign-in, approval, preparation/roster write, installation, push delivery or actual physical device tests. Release and push switches remain disabled; the tests do not submit forms or create accounts.
- Outstanding release gates: uninstalled Free Agency guard and previously blocked regression, authenticated staging workflows, physical device installation, and controlled production migration compatibility review. Push may be deferred as a separate release. Do not merge or deploy merely on the basis of guest-route success.

### Authenticated staging QA and offline release gates

The authenticated browser suite is opt-in, separate from the already-passing guest suite. It must use two disposable, already-confirmed and fully registered **staging-only** accounts, never a real league account or a service-role key. Use unique email addresses beginning with `ccteamclash-qa-`, `ccteamclash-qa+`, or `ccteamclash-qa.`. Both accounts must have linked synthetic player records and active published-season roster memberships. One must have an approved Player profile and the other an approved Captain profile with a captain team assignment. Do not link either account to an existing player or change a real captain's permissions. Create and confirm them through the staging Auth administration interface and approved registration/role assignment process, with no live email campaign or notification delivery.

1. In the staging project only, prepare the disposable QA identities and verify the profile/roster conditions above. A staging-only count confirmed no matching QA profiles as of this checkpoint.
2. In GitHub repository Actions secrets, add `CCTEAMCLASH_QA_PLAYER_EMAIL`, `CCTEAMCLASH_QA_PLAYER_PASSWORD`, `CCTEAMCLASH_QA_CAPTAIN_EMAIL` and `CCTEAMCLASH_QA_CAPTAIN_PASSWORD`. Keep passwords in the secret manager, never in source, workflow inputs, logs, chat or screenshots.
3. Manually dispatch **Staging runtime and mobile browser smoke** on the integration branch with `authenticated` enabled. If GitHub does not expose dispatch for this branch-only workflow, run the existing script in an approved isolated local environment against the staging URL. Do not merge merely to expose a workflow button.
4. Record both surfaces and browser engines, sign-in, profile/team routing, captain denial for the player, captain dashboard access, sign-out and denial after logout. This is read-only with respect to league records; it does not test approvals, roster edits, matchday saves or signup confirmation.
5. Separately verify actual device installation, offline/reconnect and save/reload on dedicated synthetic staging accounts. Leave release/push disabled; do not use production to test staging-only workflows.

Commit `af3ed34f7960a187f33efec62cb462c91c7aa9d6` also adds guest denial checks for Commissioner Office, Captain Home and private notification settings in both browser engines and surfaces, and real Chromium service-worker registration, manifest, synthetic offline form cancellation, offline fallback and retry checks. These additional checks are not marked passed until the relevant Actions run completes. The earlier 24 guest route checks passed at `6dec3e997279ab0a161e54d29f8faee818008b63`.

Provisioning QA accounts and repository secrets requires authorized administration; no credentials or role assignments have been created by this checkpoint. Do not retry the previously blocked Free Agency regression through an alternative tool or bypass its release gate.

### Production registration compatibility — December 3, 2026

Commissioner explicitly declined the paid isolated rehearsal and approved proceeding with the reviewed additive registration patch. Production migration `20261203172151_production_registration_compatibility` installed from `supabase/release/candidate_production_registration.sql` (commit `7f418773e2a41a6c57f24c0c41766d39b7e1ac28`, blob `db73c72316dad7e2955f7719ad30d67197ff8326`). Do not replay the branch's staging registration migration or this candidate over production. The account-deletion column was added without changing existing deletion/foreign-key semantics; no profile has a non-null deletion marker. Both public new registration RPCs are security invoker wrappers over private implementations; anonymous execute is denied on all four functions, authenticated execute is granted. Production CI publication and legacy player setup function definitions match their pre-install hashes. The release singleton table is still absent. No data backfill, release activation, push delivery, or merge was performed.

Security advisor after installation returned four findings: one informational RLS-without-policy, one public extension warning, one authenticated security-definer warning, and leaked password protection warning; neither newly installed RPC was named in those findings. Catalog and privilege verification passed; authenticated production registration behavior was not exercised. Remaining production migration compatibility, legacy registration coexistence, account retention/deletion dependencies (including Level Up and Clash Pulse), current production CI preservation, and unverified Free Agency migration still require review. Do not install the staging-only legacy CI implementation or blindly replay migrations. No paid test branch was created.

### Production matchday preparation compatibility — December 3, 2026

Production migration `20261203172413_production_matchday_preparation_compatibility` installed atomically from `supabase/release/candidate_production_matchday_preparation.sql` (commit `a450ff67adf8ee92e5546e18f409080509dd6dca`, blob `f127ad95675d89fedbb40b13d97ff60bfa5da4f3`). Combines the first two staging preparation migrations, excluding replacement of the existing production deadline helpers and their grants. Do not replay either staging migration or this candidate on production.

Post-install catalog checks: existing attendance noon deadline, 3 PM roster deadline, attendance-open helper and production CI publication definitions have identical pre/post hashes. December 4 deadlines remain noon and 3 PM Eastern. Preparation allowlist and potluck tables each contain zero rows; RLS enabled and raw anon/authenticated SELECT and authenticated INSERT denied. The league-wide release table is still absent; no match is in private preparation mode. The four new public RPCs are invoker wrappers; only aggregate attendance counts are anonymously executable. The aggregate function returned both team totals for all four published December 5 fixtures with privateAttendance=false, without individual player details. Other functions require authentication and internal authorization. The locked roster absence RPC remains restricted to commissioners/participating captains after lock and two manifests. This last authorization was inspected in source and grants, not verified via signed-in production tests.

Security advisor still reports four findings: one RLS/no-policy informational item, one public extension warning, one authenticated security-definer warning and leaked-password protection warning. No newly installed function named in warning findings. This is infrastructure installation, not release activation; no attendance, roster or potluck data was intentionally written. No merge or push changes. Authenticated browser verification, remaining clubhouse/notification/release migration reconciliation, account deletion compatibility, and the unverified Free Agency migration remain open.

### Production Clubhouse organization compatibility — December 3, 2026

Commissioner approved a reduced initial release: captain announcements, polls, attendance, round availability and home-team potluck. Preserve the existing discussion feed and content; defer social enhancements, advanced moderation, reactions enhancements and social notification delivery. Current-season adoption review found only one team contributing, one post, three reactions and no comments. Do not treat read markers as actual page visits.

Production migration `20261203172942_production_clubhouse_organization_compatibility` installed from `supabase/release/candidate_production_clubhouse_organization.sql` (commit `03c2e92ce976cd6cdf5a2d03e94f566239675512`, blob `4fdf5d532febd5b46b5ed06a68b14f0d4c33eecc`). Do not replay the staging equivalent. All three new private tables are empty, RLS enabled, raw anon/authenticated reads and authenticated inserts denied. Public read/write RPCs are invoker wrappers and anonymous execution is denied. Existing discussion counts unchanged (one post, zero comments, three reactions). Allowlist remains empty and league-wide release table absent, so the new organization tools remain disabled. No notification hooks installed or messages sent. Signed-in voting/announcement functionality remains unverified in production. Account retention and deletion compatibility must be resolved before activating tools that reference author profiles. No pilot program is required.

Next: reconcile account management/captain permissions and league-wide release dependencies. Keep existing notification delivery behavior untouched until separately reviewed; defer new social delivery. Verify legacy discussion routes still work against production without staging-only moderation/mute/report schemas, and do not remove existing security protections merely to reduce scope.

### Production commissioner and captain application review security — December 3, 2026

Production `20261203173213_production_commissioner_routing_hardening` installed from `supabase/release/candidate_production_commissioner_routing.sql` at commit `c1df408613fb151e81ab1fbe5eac98fb0ff939e6`. The initial candidate had a dollar-quote syntax error; catalog verification confirmed no routing change from that failed attempt. The corrected candidate succeeded. The two commissioner routing implementations were compared with actual production and differ only by intended account-state/null validation and security wrapper changes.

Production `20261203173337_production_captain_application_review_hardening` installed from `supabase/release/candidate_production_captain_application_review.sql` at commit `36ab75558a099da7e73a0415d5d545449e9d784d`, blob `65ebbb72bb63db4e4e4803a8917a1600d4e7373e`. Four-argument review implementation matched production after normalizing only intended account-state/null-status guard additions and schema relocation. The one- and two-argument public overload definitions are unchanged, including their existing privileges; the four-argument public entrypoint is now an invoker wrapper and denies anonymous execution. No application approval, rejection, transfer, roster modification or reminder was invoked. CI publication and roster lock definitions remain unchanged. Release table absent, allowlist empty. Signed-in production review tests not performed.

Do not replay these staging migration equivalents on production. Captain reminder hardening, legacy account deletion, notification/release controls, and remaining registration compatibility are separate. The previously unverified Free Agency migration remains blocked; do not retry, bypass its regression gate or silently omit it from an approved release. No new features enabled, no main merge, no Vercel actions.
