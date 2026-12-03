# Authenticated staging QA — setup and evidence

This is a technical test, not a team pilot. Do not use a real player or captain account. Production project is excluded. No account credentials belong in Git, this document, or chat.

## Prerequisites (verified 2026-12-03)

Staging project: smnhoxujttckdvjsrhsz. Aggregate check found zero dedicated QA accounts, zero ready QA players, and zero ready QA captains. Authenticated tests have not run.

1. In the staging project's Authentication > Users dashboard, create two distinct dedicated test identities using controlled email addresses starting with ccteamclash-qa- (or ccteamclash-qa+). Verify the email and set a unique password for each through the supported Auth interface. Do not insert Auth records manually or reuse real accounts.
2. Using staging account/commissioner management, connect each to a synthetic test player. Assign one approved Player and one approved Captain, each with active membership in the active, published, nonarchived staging season. Captain's assigned team must match that membership. Use staging-only data; do not edit actual players or their captain permissions.
3. In GitHub Actions repository secrets, set CCTEAMCLASH_QA_PLAYER_EMAIL, CCTEAMCLASH_QA_PLAYER_PASSWORD, CCTEAMCLASH_QA_CAPTAIN_EMAIL, CCTEAMCLASH_QA_CAPTAIN_PASSWORD. Keep CCTEAMCLASH_STAGING_PUBLISHABLE_KEY staging-only. Use the secrets interface; do not disclose credentials.
4. After the approved code-only main merge, run staging-runtime-smoke from main with authenticated=true. Alternatively select the reviewed release or original integration branch. If dispatch is unavailable, check out the exact approved commit locally and use the existing staging-only commands with credentials injected privately. Keep TEAM_CLASH_APP_LAUNCH=false and TEAM_CLASH_PUSH_LAUNCH=false. Do not relax URL or email guards.

## Required evidence

Record run URL and commit, actual results for app and website on Android Chromium and iPhone WebKit, separately for Player and Captain. Check login, role, team navigation (app), captain page denied to Player and accessible to Captain, sign-out, guest denial, no browser exceptions. This is eight role/surface/browser combinations. Failures must be fixed and rerun, not marked passed by review.

This smoke test does not test new feature writes or enabled release behavior; keep activation blocked until separate staging functional evidence is available. Never substitute production users or impersonate an actual player. Existing Free Agency regression remains independent and blocked.
