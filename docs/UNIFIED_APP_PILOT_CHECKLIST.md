# Unified app pilot: release checklist

**Scope:** `integration/unified-app-2026-12-02` only. No merge to main, production promotion, production migrations, production secrets, or live player notifications during development.

## Preview and staging

- Staging Supabase: `smnhoxujttckdvjsrhsz` (ccteamclash-staging).
- Production Supabase: `iwyssbrekhwkjnlagxzc` (never use for pilot writes).
- Vercel branch-specific preview variables: `NEXT_PUBLIC_APP_SURFACE=true`, staging URL and matching publishable key, explicit staging and production URL guards. Do not copy service-role credentials, cron secrets or Resend credentials from production.
- Keep `MATCHDAY_PREPARATION_PILOT=false` and `MATCHDAY_PUSH_PILOT=false` until the appropriate test phase. Keep the database pilot-team allowlist empty until the commissioner selects a team.
- Preview must be access protected. Do not distribute an unrestricted bypass link.
- For the initial smoke test, use an approved staging account and password sign-in. Do not email players or assume live credentials work in staging. Verify staging auth redirect settings before any email-link or OAuth test.
- Keep staging notification queue and push dispatch cron jobs disabled and push config disabled. Do not use production VAPID keys or existing live subscriptions.

## Device smoke test (Android Chrome and iPhone Safari)

1. Open the protected app preview; verify Home, Team, Matchday, League and Me tabs, active tab state, safe-area spacing and browser back navigation.
2. Sign in using a staging test account. Check that team information and own statistics are correctly scoped. Sign out; verify private information is no longer visible.
3. Add the preview to the home screen on a test device; confirm correct launch origin and app icon. Check offline banner, offline navigation and recovery; offline saves must never claim success.
4. For a commissioner-authorized pilot team only, enable the preparation switch and configure the exact same team in the server environment and staging database. Test Yes defaults to both rounds, one round can be deselected, neither cannot be selected, and No clears food/rounds. Home food requires a category and item except None; away food is hidden. Confirm save/reload and changes before Friday noon Eastern; menu-only after noon does not alter roster availability.
5. Verify the shared menu totals count attending players only. Captain sees None/unanswered names, ordinary teammates see counts only; opponents/public see no private responses.
6. Test Friday 3 PM official lock, both saved roster manifests and the locked worksheet. Compare both teams, explicit Not Coming, season records, CI and assignment boxes. Print on US Letter; verify headings and section divider, no app navigation, no duplicated players and readable names. Print potluck separately.
7. Before real push delivery, verify dedicated staging keys and dispatch URL, allowlisted test recipient and no copied live subscription. Test opt-in, opt-out, Friday 9 AM Eastern scheduling, single delivery and notification deep link. Enable automatic jobs only after controlled delivery succeeds.

## Go/no-go

- Record the exact Git commit, Vercel preview ID, staging migration versions, test device/OS and test results.
- All database regression scripts should pass in rollback transactions; rerun the two surface builds and app navigation/service worker tests.
- No public release until the commissioner approves the single-team pilot results.
- Stop pilot by disabling both environment switches, removing the database allowlist, disabling push config and queue/dispatch jobs, then rebuilding the preview. Do not delete player records to roll back.
