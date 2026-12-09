# Public player disclosure policy

Install player-disclosure.sql after the archive and privacy migrations. Staging only so far; production unchanged. Approval list starts empty. The initial dataset retains official team scores, schedule, courses and historical team matches, but individual identities, matchups and rating facts are withheld until reviewed. A player must have their own published competitive record as well as an approval. Never infer age from name, rating or division.

The private owner-managed player_disclosure_approvals table accepts adult_reviewed or youth_permission_reviewed only after appropriate human review. Do not bulk-approve unknown ages. There is no public or service-role write access. The commissioner approval UI and authenticated review RPCs are implemented in disclosure-office.sql; do not create actual approvals during testing.

Current contests involving any unidentified or withheld participant and historical player perspectives involving withheld opponents or partners are suppressed, including their linked CI facts. This makes individual and partnership statistics incomplete until sufficient participants are reviewed; disclose coverage limitations. Team scores remain unchanged. Season rating records for approved participants are available; missing contest movement must not be interpreted as zero.

Any approval insertion, deletion, update or truncation closes the release, API, MCP and refresh switches and clears both stored snapshots atomically. Rebuild, verify and reapprove release before serving again. Previously downloaded files cannot be recalled. Data endpoints now use no-store to avoid retaining stale public responses. Any caches from an older deployment must be purged before release. Existing site player pages are not changed by this policy.

The standalone raw SQL/export program predates the disclosure policy. It is internal-only and must never be used as a public export or published archive. Use the gated, filtered snapshot for public release.

Staging migration and rollback-only player-disclosure.test.sql succeeded. No actual player approvals were persisted. Final staging snapshot is team-only and locked. Remaining: owner review of eligibility, browser verification of the commissioner approval interface, hosted staging credentials, external integration and cost controls.
