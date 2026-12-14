# Clash Rewind 2026–27 — season finale plan

Status: planning only; do not publish the experience until the championship and outstanding matches are complete.

## Experience
- Standalone `/rewind` with League Rewind, Team Rewind, and signed-in My Rewind.
- Full-bleed vertical scroll chapters with distinct color backgrounds, scroll-triggered transitions, accessible chapter navigation, reduced motion, animated statistics, team colors/logos and shareable cards.
- Build from published results and canonical CI facts; retain source match IDs, snapshot date and rating model version. Do not recalculate CI independently.

## Scroll-first editorial design (approved direction, December 14)

Replace the earlier swipe-card-first idea with a single continuous, vertically scrolling long-form page. Each chapter has a full-bleed, distinct background color and one dominant statistic or visual. Native scrolling is the primary interaction on desktop and mobile; no forced autoplay, scroll hijacking, or horizontal navigation. The website header returns on exit, with a discreet chapter progress indicator during Rewind.

Proposed palette and sequence (design defaults, subject to visual review; all numbers regenerated at season end):

| Chapter | Background | Foreground | Scroll reveal |
|---|---|---|---|
| The Clash Rewind | Ink #101820 | Cream #FFF6E3 | Oversized year and title, animated disc flight arc |
| We Showed Up | Golden yellow #F6C344 | Ink #101820 | Player count and team participation |
| Every Throw Counts | Cobalt #2148C0 | White #FFFFFF | Singles/doubles counts and expanding bars |
| Protect Your Turf | Pine #154D3B | Cream #FFF6E3 | Home/away comparison, contour lines |
| Changing the Narrative | Coral #F37658 | Ink #101820 | Standings, team momentum and logo reveals |
| Against the Odds | Violet #553198 | White #FFFFFF | Upsets and win probability reveals |
| Leveling Up | Lime #C8F35C | Ink #101820 | CI gainers and individual achievements |
| Going the Extra Mile | Teal #006B70 | White #FFFFFF | Routes drawn across a simplified map; completed-match mileage only |
| More Than a Meal | Warm cream #FFF0D6 | Ink #101820 | Estimated meals, hospitality photographs |
| Building Something Special | Rust #A13C28 | White #FFFFFF | Three temporary courses and two extra Burnt Mill Creek community days |
| The Champions | Deep navy #182A50 | Cream #FFF6E3 | Championship result and season honors |
| Eight Teams. One Community. | Sky blue #B9DDF2 | Ink #101820 | Full-width fellowship photo montage and closing words |

Implementation: CSS custom properties per chapter; responsive semantic sections with min-height: 100svh where appropriate (allow expansion for content and small displays); IntersectionObserver reveals with progressive enhancement; CSS opacity/transform/clip-path transitions and bounded count-up effects; sticky visuals only within individual chapters where beneficial. Use native vertical scroll with normal browser behavior. A colored backdrop changes as chapter boundaries pass, with restrained crossfades or directional wipes. No global site theme changes. Keep meaningful content and final numerical values available without JS, with reduced-motion mode disabling animation, no mandatory snapping, keyboard-accessible chapter links, tested contrast, and responsive image loading. Reuse section primitives for League, Team and My Rewind; team colors may personalize the latter two while maintaining chapter contrast. Include print/static fallback. No production publication before the season finale.

## Beyond the Scorecard
Make fellowship the closing chapter, with candid season photographs and the closing line “Fun. Fellowship. Disc Golf.”
- Estimated meals served = total actual individual singles appearances (one per player per singles contest, including a present player with no opponent; exclude absent players and empty placeholders, do not restrict to CI-rated contests). This is a proxy, not an audited catering count.
- Celebrate volunteers setting up three temporary courses and two additional community days introducing people to Burnt Mill Creek.
- No charitable contribution or volunteer-hour totals at present.
- Unique players, first-time/returning players, courses visited, and travel.

## Travel methodology
Use the course as the assumed home base for all players on each team. Beast Mode uses Brunswick Town/Fort Anderson for the **entire 2026–27 season**, for Rewind travel only. This override does not change official home-course identity, fixtures, venue classification or CI advantage. Both teams travel to a venue different from their base, even when designated home. A home-base fixture contributes zero modeled miles.

Coordinates below are latitude, longitude; course pins from UDisc course directory except Brunswick Town from the league's stored Google Maps place pin. Use public course locations only; no player addresses.

| Key | Course | Address | Latitude | Longitude |
|---|---|---|---:|---:|
| BT | Brunswick Town/Fort Anderson | 8884 St Phillips Rd SE, Winnabow, NC 28479 | 34.0404327 | -77.9461752 |
| CC | Cougar Country | 1 Leeds Rd, Boiling Spring Lakes, NC 28461 | 34.020893 | -78.063835 |
| CH | Castle Hayne Park | 4700 Old Ave, Castle Hayne, NC 28429 | 34.333984 | -77.90461 |
| KB | Joe Eakes Park | K Avenue & S 7th Ave, Kure Beach, NC 28449 | 33.997681 | -77.911537 |
| NC | Northeast Creek Park | 910 Corbin St, Jacksonville, NC 28546 | 34.7470505874 | -77.3581653216 |
| SC | Splinter City | 3383 Splinter City Rd, Myrtle Beach, SC 29577 | 33.6589785104 | -78.9295735262 |
| WT | Wild Turkey | 20000 US-17, Hampstead, NC 28443 | 34.4205159441 | -77.6453644135 |
| BMC | Burnt Mill Creek | 2000 Chestnut St, Wilmington, NC | 34.2397359125 | -77.9224190073 |
| HH | Beast on Honey Hill | 2210 Honey Hill Rd, Hallsboro, NC 28442 | 34.3055937198 | -78.6553922748 |

Team bases: Beast Mode=BT; Cougar Country=CC; Dark Knights=CH; Hayneous OG's=CH; Kure Beach=KB; Ninjas=NC; Riptide=SC; Wild Turkey=WT.

Road-distance cache: query a driving router for base-to-venue and return routes (prefer routable parking access), record provider, endpoint coordinates, distance, route geometry and date. Sum outbound and inbound road miles. Never silently substitute straight-line distances. For player-miles, multiply each team's route by distinct actual participants across singles and doubles per matchday, excluding no-shows. Count a player once per matchday even when competing in both formats; if loaned, use the team represented and deduplicate appropriately. For same-site same-day playoff rounds count each team's trip and each participant once. Player-miles are not vehicle-miles and are estimates. Keep team mileage and player mileage separate. Avoid duplicate trips for postponed or canceled fixtures; include played makeup dates and playoffs. Do not count the extra community days toward team match travel without attendance data.

## Route inventory (schedule checked December 14, 2026)
Each row is a team/date/venue trip; zero-distance trips omitted. Remaining scheduled routes are projections until played.

| Round | Team | Base | Destination | Status |
|---|---|---|---|---|
| 1 | Wild Turkey | WT | CC | Played |
| 1 | Dark Knights | CH | BMC | Played |
| 1 | Kure Beach | KB | BMC | Played |
| 1 | Hayneous OG's | CH | NC | Played |
| 1 | Beast Mode | BT | SC | Played |
| 2 | Dark Knights | CH | BMC | Played |
| 2 | Beast Mode | BT | BMC | Played |
| 2 | Cougar Country | CC | CH | Played |
| 2 | Ninjas | NC | KB | Played |
| 2 | Wild Turkey | WT | SC | Played |
| 3 | Hayneous OG's | CH | BT | Played |
| 3 | Riptide | SC | KB | Played |
| 3 | Dark Knights | CH | WT | Played |
| 3 | Ninjas | NC | CC | Postponed |
| 4 | Riptide | SC | CH | Scheduled |
| 4 | Wild Turkey | WT | CH | Scheduled |
| 4 | Cougar Country | CC | KB | Scheduled |
| 4 | Beast Mode | BT | NC | Scheduled |
| 5 | Beast Mode | BT | HH | Scheduled |
| 5 | Kure Beach | KB | HH | Scheduled |
| 5 | Dark Knights | CH | CC | Scheduled |
| 5 | Hayneous OG's | CH | SC | Scheduled |
| 5 | Ninjas | NC | WT | Scheduled |

Refresh from official schedule at season end, use actual course IDs rather than historical match slug names, and append playoff venues. Current route inventory is not final. Routing request was blocked during planning; no verified road mileage yet.

## Presentation and checks
- “Going the Extra Mile”: combined team round-trip miles, distinct player-miles, longest team journey, team travel leaderboard, animated course map.
- Use whole miles on cards, retain unrounded distances in calculations.
- Verify every played fixture produces exactly two team trip records before matchday deduplication, same-base trips equal zero, neutral-site travel includes both sides, and the Beast Mode override applies throughout.
- Keep the Rewind unpublished until reviewed after the championship.

