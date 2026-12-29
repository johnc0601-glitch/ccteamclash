# Navigation performance policy

The Matchday route remains dynamic, including its match status, current score, roster lock, attendance, authorization, potluck, and Clash Challenge data. Never share-cache those request-dependent values or force full-route prefetch for Matchday, account, team-specific management, captain or commissioner pages. A read of Matchday can also run existing snapshot or projection lifecycle work.

The separate public briefing is cached by current data-source URL, matchup identities/names, season, date and course, using the existing 300-second live league policy, and result/schedule/team/season/historical-stat invalidation tags. Its anonymous read retrieves canonical published contest participants only for earlier fixtures involving the two teams; it does not retrieve CI movements. Errors are handled outside the cache. Existing presentation math and roster protection are unchanged.

The canonical single-event lookup checks the fixture, published round and published schedule without enumerating every league schedule. Do not substitute a round anchor for a confirmed match date when the fixture is TBD. Keep public slugs, the home/away orientation and lifecycle bucketing intact.

Desktop primary navigation uses Next.js adaptive prefetch for selected common public destinations; footer prefetch remains disabled. In the PWA, only Home, the public team directory, and League use adaptive prefetch. Private/identity-dependent tabs are loaded on demand. Do not set a global nonzero dynamic stale time or force full prefetch for dynamic routes as a shortcut.

Run `npm run test:performance` with changes to these paths, plus schedule, statistics, matchday/final scoreboard and theme verification as appropriate. Compare repeated, same-connection RSC response completion for the same fixture and environment; include mobile/desktop click-to-content timing separately. A fast cached public match briefing is not evidence that authenticated preparation, lock, or final publication works. Validate those with authorized staging fixtures.

A persistent general site header would require a coordinated layout migration across web, PWA, standalone potluck/print, management and Level Up surfaces. That restructuring is deliberately not included in this scoped pass.
