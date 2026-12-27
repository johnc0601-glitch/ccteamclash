# CC Team Clash — AI preview production playbook

Standing instructions for preparing a future round preview from scratch. Approved editorial direction: Round 4 (2026–27), including the magazine-style story and the persistent Matchday layout. Read this file before creating content, implementing a preview, or publishing anything. Use current league data; none of the examples or player selections from an earlier round are reusable facts.

## 1. Purpose and products

The preview should give members a reason to look forward to Matchday, explain each **team** matchup, provide useful logistics, invite participation, and reinforce the league's fellowship. It is not a prediction report, a ranking of individual players, or a substitute for the official scorecard.

Produce two connected but distinct experiences:

- **Round preview:** a standalone, mobile-first editorial page covering every scheduled fixture in a round. It has a beginning, four matchup chapters when there are four fixtures, and a closing. Use the approved Round 4 magazine as the visual and writing reference. The number of chapters must follow the actual schedule, not a fixed assumption.
- **Individual Matchday:** the same permanent URL before, during, and after a match. The magazine-style matchup card, results, conditions, rosters, preparation and editorial context share one information architecture. Official results take priority without rebuilding the whole page after play. Link each magazine chapter to the actual Matchday.

Do not create a homepage post, feature the article, send email, or activate a challenge or notification just because a preview was built. Obtain separate commissioner authorization for those actions. A public, link-only page is sufficient.

## 2. Preflight: verify first, draft second

1. Identify the requested season/round and its published fixtures from the authoritative schedule, including pending/rescheduled/cancelled matches. Resolve actual match IDs and canonical public slugs, team IDs, venue IDs, date/time in America/New_York, and away/home orientation. The ID string may contain obsolete team names: never infer teams from it. Do not turn a provisional or rain date into a confirmed date. Preview deployment data may be stale; verify production read-only.
2. Check the existing round article, individual saved excerpts, all previous previews and recaps **this season**, player highlights, and the latest commissioner corrections. Build a coverage ledger keyed by player ID (not name alone), including prior round, article URL and team. Only a previous explicit Players to Watch spotlight triggers a repeat warning. Recap recognition and unstructured preview mentions are informational; opponent-only references are not repeats. Review unresolved aliases manually, and seek a different eligible story unless the commissioner requests a repeat. Select at least one eligible woman per round; verify recorded gender/pronouns, never infer from a name. Do not treat a woman as a token or rank her against men.
3. Verify season roster membership, active status, actual recent league appearances, current team and any loans. A rostered player with no relevant recent appearances is not automatically a suitable spotlight. Respect known absences, exclusions and corrections (for example Carson and Dwain were excluded for Round 4; reverify future availability rather than treating dated exclusions as permanent). Do not infer attendance from a registration, rating or name on a roster. Never expose private availability or speculative individual pairings.
4. Calculate facts from published/final results in the relevant season before the fixture date. Read all pages of archived matches/contests; deduplicate; verify matching team IDs or normalized historical names, current away/home orientation, team changes, ties and playoffs. Record the date/source and numerator/denominator for every claim.
5. Check CI from the authoritative Clash Index source with its effective date, and reconcile rating history or a user-provided correction using the existing rating service when needed. PDGA rating and CI are different measures. Do not use today's PDGA value in a historical calculation or silently substitute it for CI. Do not adjust CI or production records as part of writing a preview.
6. Cross-check venue/course facts and hosting history against the course directory and schedule/results. Never assert home-course benefit or a hosting pattern on a tiny or unverified sample. Cite the official/authorized source. A previous result from a different layout is not necessarily comparable.
7. Produce an internal fact sheet per match: official identifiers and logistics; season records; archived **team** series with ties and sample; season points percentage; singles and doubles W–L–T and sample; venue and home/away splits; player coverage and evidence; proposed team storyline, one What to Watch question; source/date and uncertainty. Leave unsupported fields unavailable, not zero. Keep fact sheet out of published prose.

Statistics: points percentage = recorded team points earned / total points available in those published matches, according to the existing league statistics service. Format win percentage = (wins + 0.5 × ties) / recorded contests played. Count a singles/doubles contest once per team, not once per player. Team head-to-head records must not mix individual contests; separate prior-season archive from current-season results. For a final page, use pre-match-date records for context and leave cumulative season statistics on the individual team pages. Never imply a retrospective query is an immutable frozen pre-match prediction.

## 3. Editorial brief and style

Read `docs/MATCHUP_PREVIEW_STANDARD.md` for the detailed writing, data and formatting rules. The newer Round 4 direction takes precedence over previous example headlines, players, and layout.

### Round article

- Open with two short paragraphs: what stage of the season/round we are entering and the general stakes or weekend rhythm. Avoid boilerplate or declaring the entire league's fate on one match.
- One chapter per actual fixture, chronological order; away team first. The hero includes team logos, names/roles, current record, date/time, venue, and archive team-vs-team series. Show **only** team-level comparison in the large statistic boxes. No individual vs individual statistics there.
- Use a distinct concise headline and roughly 75–100 words of team-level synopsis (adjust to fit). Start with tasteful mascot-centric language: a tide rolling in, Knights holding their ground, Ninjas moving quietly, Cougars defending territory, etc. Vary verbs and metaphors; stay neutral. Follow with verified facts and the stakes, not a list of teams each side has beaten. Never exaggerate or manufacture a rivalry.
- **Players to Watch:** generally two players per team, short, specific write-ups (roughly 25–45 words each). Balance evidence, contribution and new coverage, prioritize recent/credible participation, and seek meaningful representation of all eligible players. Full names and CI when confirmed, label provisional/unknown data properly; mention singles/doubles or team-opponent scope, and acknowledge small samples. Focus on team contribution, not predicted personal pairings. Do not speculate about an absent or injured individual.
- **What to Watch:** one concise, memorable team-centered question with a modest mascot flourish and a real strategic angle. It should not repeat the player paragraphs or call out a particular opponent matchup.
- Link each chapter to its canonical Matchday for course details, rosters and scoring.
- End with one warm, personable, collective paragraph about seeing familiar faces, fellowship, fun, gratitude for those making Matchday possible, and enjoying the round together. Do not lecture, say “I'm looking forward,” mention a new year without relevance, or show research/methodology. Then a small, proportionate, understated regulation-style basket mark and **Fun. Fellowship. Disc Golf.** A genuine fellowship/potluck photo is optional when relevant and approved. Do not fill the page with unrelated action photos.
- If the existing Clash Challenge is active and appropriate, show a simple link with approved pick'em wording. Do not create odds or publish the commissioner's private projections.

### Individual page

The Matchday is a practical briefing first and editorial second. Avoid duplicating the entire round feature: use the saved matchup excerpt as the concise storyline and What to Watch, with an optional full-round link. A fuller verified player-focused excerpt is acceptable within the 2,000-character limit. Before attendance is confirmed, do not present expected participation as definite. Expand/refine approved editorial on Friday **only** when new verified information warrants it; don't promise an automated update.

Keep research provenance, CI effective date and record scopes in a compact note by relevant data or editorial when needed, not a long end-of-page how-we-did-it paragraph. Give the commissioner the draft and fact sheet for review and preserve their exact approved wording.

## 4. Design and implementation

### Standalone magazine page

Use the existing Round 4 magazine and canonical article as reference:
- `src/app/stories/round-4-magazine/` (`page.tsx`, `Magazine.tsx`, `magazineData.ts`, `Magazine.module.css`)
- canonical article: `/stories/2026-27-round-4-preview`
- magazine reference: `/stories/round-4-magazine`

Reuse the structured published story as the editorial source of truth, rather than duplicating it in hardcoded UI. Generalize the date, round, count, teams, records, series, slugs, photos and cover assets from verified data. Keep previous editions intact. Existing Round 4-specific parser and constants are a reference, not a future-round renderer: adapt/generalize them appropriately and test all chapter counts. The existing fixture marker format is `:::preview|away|away record|home|home record|date/time|course|public slug`; the story body uses a `##` chapter heading, `### Players to watch — TEAM` groups, bold name/CI lines and `**What to watch:**`. If using a new schema, preserve canonical articles and add tests; never silently drop malformed chapter or player content.

Visual hierarchy: approved course cover (correct logo, location and hole number, season-appropriate weather), introductory copy, compact jump navigation, matchup chapters, fellowship closing, optional Challenge link. Use official logo assets and team colors, native aspect ratios (`object-fit:contain`), square logos in square/transparent treatments and circular logos only in round treatments. Equal columns, consistent card spacing, legible type, tasteful watermark, no clipping/sliding cards or unnecessary navigation overlays. Give course photography real breathing room: text must not cause the actual scene to be redrawn. Retain accurate basket placement, terrain and layout; winter in coastal NC need not mean snow. Use authorized photos, credit the source when required, and identify AI-assisted edits. Never invent a course photo or mislabel a hole.

### Persistent Matchday page

Reuse:
- `src/app/matches/[id]/page.tsx`, canonical routing in `MatchPublicIdentity`
- `MatchBriefingHero`, `MatchBriefingDetails`, `MatchPreview`
- `StableMatchdayRosters`, `MatchdayInfoStrip`, `MatchdaySection`, `StableFinalMatchday`, `FinalMatchdayV2`
- `src/services/matches/StableMatchday.ts`, `loadMatchBriefing.ts`, `MatchBriefingData.ts`

Keep the following order across lifecycle stages, with the actual team identity and score/result slot always at the top:
1. Team matchup hero: official logos, home/away, records (pre-match) or published final score, status, date/time, venue/directions and team archive H2H.
2. Dedicated results card: upcoming placeholder; on Matchday official source link when validated, pending publication state; final score, existing singles/doubles results, adjustments, ties, unplayed slots and verified upset toggle. Do not invent a live feed or recalculate/correct official results in the preview.
3. Conditions and roster/attendance information strip; forecast according to existing Monday gate, frozen weather when a final snapshot has it.
4. Side-by-side roster cards and authorized user/team management/preparation tools. No public individual responses.
5. Match preview, By the Numbers comparison, previous meetings, course context, course details, and feed/photos. Do not add a separate Detailed Team Statistics or Team Information panel to redesigned Matchday pages: the briefing covers matchup-relevant figures and team pages hold the wider season statistics. Keep same anchor IDs and stable location; after official results, the lower preview can collapse so results stay prominent. Preserve existing Challenge link during its approved window and existing commissioner-only estimates.

Production implementation is deliberately scoped to the 2026–27 rounds 4 and 5 in `usesStableMatchday`. For an authorized future rollout, extend this centrally by season and round, not by copying match IDs, rewriting a page per fixture, or allowing a URL query to expose sample data. Preserve old completed rounds. The design simulation (`?design=verified`) is non-production only; never mix sample scores or roster names into real routes. For missing data, show an explicit unavailable/pending message; keep other sections working. Never substitute fictional editorial for a missing row.

## 5. Rosters, roles and scoring invariants (do not change)

Use existing services, permissions and actual season roster/snapshot sources, not custom prediction/attendance logic. All times Eastern and calculated from the **actual match date** with the existing `MatchRosterLock` helpers.

| Stage | Public roster display | Authorized tools |
|---|---|---|
| Before Friday noon | Active season roster names and size, counts pending. No attendance status or round flags. | Existing personal Yes/No/Unconfirmed response, singles/doubles, team potluck and authorized captain controls during their existing windows. |
| Friday noon to 3 PM | Aggregate confirmed/no/unconfirmed counts only via the existing authorized summary RPC; season roster names without individual response indicators. | Player response closed; captain review/edit within current permissions. |
| Friday 3 PM lock and later | Official locked snapshot, names/count, gender split only if all relevant recorded genders are reliable. Clearly distinguish official roster from actual participation. | Approved export/print, correction and captain unlock/relock tools per existing authority. |
| Matchday / awaiting results / final | Same frozen official roster; scoring takes priority. Results come from existing official publisher and snapshot. | Existing live entry, finalization, scoring adjustment, private saved response and menu read-only flows; no roster editing on completed matches. |
| Postponed/cancelled/unavailable | Explicit status, no stale confirmed counts or assumed locked lineup; recalculate deadlines after schedule changes. | Follow existing schedule, recovery and correction procedures. |

Do not expose individual response values, availability, opponent scouting or private commissioner predictions to other teams/public visitors before or after lock through the new cards. Do not infer gender or singles/doubles availability from names, contest participation or aggregate counts; current official roster snapshots don't retain round-availability flags, so omit those splits unless a genuinely authorized published aggregate exists. Player roster/disciplinary constraints and commissioner privileges are existing domain rules, not presentation concerns. This UI does not by itself harden legacy database policies; any RLS changes, private feature activation or changes to the roster lock process require separate approval and tests.

Keep existing eligibility/loans, team roster limits, women's protection, attendance and no-show penalties, participation/scoring rules, fixed Clash Challenge line, potluck, scouting, print, commissioner rights, offline/phone behavior and existing deep links. Do not alter competition logic, CI, data permissions or schedule merely to improve presentation.

## 6. Build, review, publish

1. Check current main and latest deployed code; read AGENTS.md, theme contract and theme guide, Next.js docs for the installed version. Prepare a scoped branch and avoid unrelated homepage or database changes.
2. Verify fact sheet, player coverage and pronouns; review the draft with the commissioner. Use the existing story and Match Preview stores; individual text is limited to 2,000 characters and the optional story link to 600. The Match Preview action is commissioner-only and refuses to change a completed match.
3. Build with staging data. To review a missing approved public editorial article, copy only its published text/story link into staging if needed without overwriting existing edits; never copy private production records/availability or silently change real fixture dates. Show mismatches explicitly.
4. Review mobile (narrow phones incl. long names, square/circular logos, text overflow and tap targets), desktop, PWA and Classic, Holiday/seasonal and Clash '86 themes. Verify every actual route, anchors, story links, course, role actions, score/fractional/tie/adjustment rows and all lifecycle states, including midnight/noon/3 PM ET, cancelled, postponed, unavailable data and published final. Simulate only on the test page. Do not claim authenticated or real final workflows were tested if no authorized test account or fixture exists.
5. Run TypeScript/build, focused roster, schedule, matchday, statistics and final score tests, `npm run test:theme-contract`, `npm run test:appearance`; report known baseline lint warnings and failures or unrun checks.
6. On explicit release approval, deploy the scoped branch to production. No homepage post/banner, feature flag, email, newsletter, migration or schema change is implied. Recheck official production pages, date/time/course, real editorial, roster visibility, results anchors and a prior round; verify deployment commit and build. If not ready, do not claim live. Record links and any residual limitations.
7. Provide the commissioner with the link-only round preview plus representative individual pages and exact release status; separately identify Round 5/future editorial not yet published, missing information, and required reviews. Never create a homepage post unless explicitly asked.

## Reusable AI task prompt

> Build the [SEASON] Round [NUMBER] CC Team Clash preview using this playbook and the current production data. First verify all published fixtures, historical team records and prior player coverage; prepare a fact sheet and mascot-centered editorial for every fixture. Use the Round 4 magazine style and the persistent Matchday template. Retain real roster, permission, scoring and schedule behavior; keep results in their permanent slot and distinguish season membership from official locked rosters. Use the actual logos and approved photography, keep the writing neutral and warm, and finish with fellowship. Show the commissioner the drafts and a test page before production unless explicitly authorized to release. Publish link-only; do not add a homepage post or send email without separate approval. Report dates, data gaps, testing and deployment status.

## Commissioner Preview Desk

Use **Commissioner Office → Preview Desk** to prepare editable rounds. The active published schedule automatically supplies rounds (Round 4 and 5 for the approved 2026–27 rollout; all published rounds in later seasons). Reference facts are read from the live league database when the desk opens; copy the research packet, return its draft JSON schema, import, review and save an append-only version. Choose the opening and fellowship photos in their respective slots, not in AI text. Saving is private and does not publish; the existing authorized publishing workflow remains separate. Reverify the research packet and inspect warnings before publication. Never list a preview on the homepage without express authorization.
