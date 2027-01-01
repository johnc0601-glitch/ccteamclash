# Website themes

For AI implementation and review, read [THEME_DEVELOPMENT.md](THEME_DEVELOPMENT.md) and [theme-contract.json](theme-contract.json) first. Run `npm run test:theme-contract` when changing themes or routes.

Classic Clash is the default and uses the original styles. 86 Clash is the first optional theme; Christmas Clash is the second optional theme. All themes use the same routes, data, components and league rules.

## Adding a theme

1. Add a unique lowercase identifier and display label to `THEME_REGISTRY` in `src/components/clash86Appearance.ts`.
2. Create a stylesheet scoped to `html[data-cc-theme="your-theme-id"]` and import it after `appearance-tokens.css` in `src/app/layout.tsx`. For new themes use `styleSystem: 'semantic'`; the selector, storage and route policy require no changes.
3. Define the theme's palette, typography and spacing using the existing `--cc-*` variables. Use `clash86-theme.css` as a reference, but do not copy its decorative styles unless needed.
4. Use shared component tokens before introducing page-specific overrides. Keep distinctive artwork in `public/themes/<theme-id>/` if artwork is needed; keep official team logos and photographs intact.
5. Run `npm run test:appearance`, the normal lint/build checks and desktop/mobile browser tests before release.

## Shared token contract

| Purpose | Variables |
| --- | --- |
| Surfaces and text | `--cc-bg`, `--cc-surface`, `--cc-surface-raised`, `--cc-surface-deep`, `--cc-text`, `--cc-text-muted`, `--cc-body-text` |
| Accents and borders | `--cc-gold`, `--cc-gold-ink`, `--cc-on-accent`, `--cc-accent-secondary`, `--cc-accent-decoration`, `--cc-panel-border` |
| Header | `--cc-header-bg`, `--cc-header-surface`, `--cc-header-deep`, `--cc-header-border`, `--cc-header-text`, `--cc-header-muted` |
| Typography | `--cc-font-body`, `--cc-font-display`, `--cc-font-score`, `--cc-font-label` |
| Cards | `--cc-radius-sm`, `--cc-radius-md`, `--cc-radius-lg`, `--cc-card-shadow` |
| Scoreboards | `--cc-score-panel`, `--cc-score-cell`, `--cc-score-border`, `--cc-score-value`, `--cc-score-label`, `--cc-score-frame-shadow`, `--cc-score-text-shadow` |
| Outcome colors | `--cc-status-win`, `--cc-status-loss`, `--cc-status-win-bg`, `--cc-status-loss-bg` |
| Browser controls | `--cc-appearance-scheme` (light or dark) |

The shared optional-theme defaults live in `appearance-tokens.css`. Existing Classic aliases (such as `--cc-light-surface`) remain supported. Prefer semantic tokens rather than new fixed colors. Some legacy page-specific styles and the distinctive 86 Clash Matchday/Challenge layouts still require individual review for a new theme; this is not a guarantee that every new palette will work unchanged.

## Scope and release checks

- Classic remains the normal default; missing or invalid saved identifiers follow Automatic.
- Device preferences use the existing `cc-appearance` key; the one-time holiday launch uses the additional `cc-appearance-holiday-2026-override` marker. No database migration.
- The installed PWA supports themes on Home, Team, Matchday, League and shared public pages. Captain Home, scouting, Matchday management and preparation also inherit the selected theme. Office, account settings, clubhouse, unknown routes and explicitly marked print worksheets remain Classic.
- Do not change scoring, CI, player availability, matchup probabilities, registration, permissions or team identity colors to implement a theme.
- Check homepage, schedule, Matchday (including fractional results), Challenge, standings, stats and articles at narrow phone, tablet and desktop widths.
- Check keyboard focus, contrast, native inputs, selected/disabled controls, cross-tab changes, refresh, switching back to Classic and navigation into/out of management views.
- Verify Classic and optional themes on both website and installed PWA. Use a separate branch; do not deploy or merge without release approval.

## 86 Clash team badges

The eight pixel-art assets live in `public/themes/clash86/teams/`. The `clash86-team-logos.css` mapping is scoped to the active retro theme and uses team identifiers, known logo source paths and accessible logo names. Original logo records remain unchanged; both web and PWA use the same theme-only artwork.

Users select a theme under Me → Theme (directly beneath the player profile) in the app, or My Profile (Sign in for visitors) → Theme on the website. The desktop website has a Change Theme dropdown in the top navigation, and the mobile menu offers Change theme immediately below Bring the Clash in the League group. The desktop League and role-gated Tools dropdowns prevent the profile link from overflowing. Selection is available without signing in and saves the preference even on Classic-only routes. Do not display selectors in Home content, the League hub or the footer. The same storage key is used independently on each origin; app and website preferences are not synchronized across domains.

## 86 Clash typography

Self-hosted Jersey 10 (headlines), Press Start 2P (short UI labels), and VT323 (scoreboards, statistics and ticker) are stored in `public/themes/clash86/fonts/` with their original SIL OFL licenses. `clash86-arcade.css` is loaded after the theme CSS; only the retro selectors use these fonts. The approved 86 editorial style applies to Matchday previews, story articles, recaps and homepage excerpts using shared --cc-font-editorial, --cc-editorial-size, --cc-editorial-leading, --cc-editorial-ink and --cc-editorial-note tokens. VT323 body text uses 19px mobile / 21px desktop, muted cream, compact line spacing, gold player/CI labels, cyan headings and lavender notes. The legacy Matchday Arial rule is overridden only inside the preview; saved copy, forms and Classic are unchanged. Mobile retro website Home uses a non-sticky compact header to prevent the title screen from being covered. No external font requests or build-time font downloads are required.

## Pixel icons

`src/components/PixelIcon.tsx` defines original 16×16 integer-grid SVG sprites for all eight weather conditions, a trophy, a disc golf basket and app navigation. Existing icons remain in the markup and CSS switches between variants only when the retro theme is active. Weather values, labels, availability and navigation behavior are unchanged. The sprites have no external image dependencies.

## Loading screen

The shared `src/app/loading.tsx` uses an original local pixel-grid coastal sunset and disc golf target in 86 Clash. The scene is decorative, status remains live and the segmented bar is indeterminate. No minimum loading duration, network request blocking, or fake completion percentage is introduced. Classic loading and shared error feedback retain their original presentation. Review this surface when adding future themes.

## Players

Both `/stats` (rankings) and `/players` (lookup and expanded player card) inherit the selected theme on web and app. Preserve team-color contrast, sortable numeric columns, search, match history, loading/empty states and captain-only add-player permissions. `/office/players` remains Classic. No player data or rating logic is changed.

## Completed Matchday results

`FinalMatchdayV2.module.css` uses the 86 terminal font for player names and result margins, square low-intensity team-color winner panels, distinct tie treatments, gold numeric totals, cyan section headings and a compact adjustment ledger. Selectors include the Matchday root to override its legacy Arial and panel rules. The fallback scoreboard has matching typography. Preserve official totals, adjustment categories, verified upset data, team colors, names and gender indicators; no results are recalculated by the theme. Check long doubles names, fractional scores and both mobile and desktop boards.

## Christmas Clash

Theme ID: `christmas`. A traditional coastal Carolina Christmas palette: evergreen surfaces, cranberry accents, warm gold, ivory text, system serif display type and readable system sans-serif UI and numbers. The shared registry and existing device-local preference are unchanged. The header uses restrained evergreen gradients, a compact holiday edition label, and original local pine-sprig artwork at wide desktop sizes; the footer uses matching greenery and a short greeting. No navigation is moved; official league/team logos, photography, weather and navigation icons remain intact. The PWA bottom navigation and shared loading treatment are themed. The original decorative SVG lives in public/themes/christmas/. No external artwork, fonts, animations beyond existing loading behavior, database changes or new permissions are required.

Initial scope: shared token inheritance across approved web/app routes; header, footer, story filter, loading card and PWA bottom navigation explicitly styled. Account, Office, clubhouse, unknown routes and print worksheets retain existing Classic safeguards. The holiday editorial review, ornament gallery, fellowship metrics and photo features are separate work. Route-specific visual review remains required for Home, Matchday, Challenge, Schedule, standings, stats, player cards, teams, editorial, League hub and captain tools, particularly legacy fixed colors and mobile header width. Do not treat token inheritance as verified full visual coverage. Classic is the normal default outside the one-time seasonal window documented below.

December 2026 scope approval: the header and footer may be restyled, but all page layouts and content organization remain unchanged. The existing homepage banner, Clash Pulse, and PWA dashboard receive scoped color and typography adjustments only. The theme launch target is December 12; the separate holiday midseason review target is December 28. Seasonal default scheduling is implemented separately below. Browser and build verification are still required.


Christmas Matchday and Clash Challenge pass: explicit scoped styles for route-owned palette, hero, both final scoreboard components, preview, weather, installed app Matchday, and Challenge picks/review. Team colors, original logos, individual outcome treatments, disabled/selected semantics, numeric scores, controls, and layouts are retained. No new route or league data changes. Browser/build tests remain outstanding; check fractional totals, doubles names, disabled controls, correct/incorrect/push results, and mobile contrast before release.

Seasonal preference policy: Automatic (seasonal) follows Christmas from December 12, 2026 through December 31, 2026, Eastern time, and returns to Classic at midnight January 1. Existing stored choices are temporarily suspended during the launch, not deleted. Visitors may select any theme immediately; that choice persists. On January 1, untouched older preferences resume, or Automatic returns to Classic. The Automatic option clears the device-local preference, and manual Christmas remains available after the holidays. This is code on the development branch, not a production deployment. The separate midseason review is unaffected.

Holiday visual review refinement: bolder dark evergreen chrome, cranberry edition label and podcast/menu accents, gold-edged decorative garland trim visible on mobile and desktop, and a matching footer. Optional shared finishing variables control featured-story lighting, card edge highlights and gold button gradients; no layout, logos, navigation or data changes. The existing pine sprig and new garland trim are local SVG assets. Visual review remains required.

Christmas Matchday intro: preserve the existing date gate, navigation-only trigger, hold/zoom/fade timing, reduced-motion behavior and Skip intro. The Christmas theme adds a gold-framed evergreen presentation with the official league logo and seasonal title; configured matchup posters remain unchanged. For a scheduled Matchday without configured art, Christmas alone may use the existing generic welcome artwork. No new images or database data required. Visual/browser checks are pending.

Final Holiday Edition branding: the public theme selector, header ribbon, and Matchday intro use Holiday Edition; the footer says Happy Holidays from the Clash. The internal `christmas` ID and seasonal dates are intentionally unchanged for saved preferences. Header and footer use a local decorative garland SVG and twelve independent CSS bulbs; only two header bulbs slowly dim on staggered cycles, all footer bulbs are static, and reduced-motion users see entirely steady lights. Existing green background shading, original logo, functioning navigation, layout and league data are unchanged; the header adds only a narrow decorative strip. Browser approval remains required.

Photographic header refinement: the approved render's top greenery and bulbs were cropped into `public/themes/christmas/holiday-photo-strip.webp` (400 × 73 WebP, 4,722 bytes), excluding its simulated branding and navigation. The actual logo, brand, ribbon, sign-in, podcast, and menu remain live elements above the decorative photo; mobile and desktop preserve the image aspect ratio, with the desktop repeating the artwork horizontally. The two center masks dim only the red and blue bulbs at staggered intervals; the other photographed lights and background never animate. Reduced-motion users see the original still image. Footer uses the same static photo. Compact-screen spacing is tightened; verify widths 320, 360, 390, 768 and desktop in a browser before release. This uses the approved artwork, not a screenshot of the whole interface.

## December 20 integration

The Holiday Edition branch is integrated against current main while preserving the newer featured Round 3 recap and Challenge leaderboard styles. The review inventory now includes all newer routes; those outside the existing approved allowlist, including Level Up (its own brand), the rewind, and the new standalone leaderboards, remain Classic-only under the existing policy. Classic and 86 Clash retain the legacy style system; new themes should use the shared semantic roles. The photographic header has two independently dimmed bulb overlays and a static footer; the old twelve-bulb illustration is not used.

Footer refinement: the photographic garland is the sole decorative greenery in the footer. The former illustrated pine sprig was removed from the footer wrapper to keep the greeting and logo uncluttered; the shared loading card retains its own small illustration.

December 20 automatic launch: the Christmas window now applies to returning and first-time visitors; visitors may opt out any time via the existing selector. The seasonal override marker is independent of navigation and the existing Classic-only safeguards.

## Standalone team potluck

The signed-in standalone potluck at `/matches/[id]/potluck` uses the shared theme registry, palette, fonts and radii (including Classic). The compact layout and colored selection outlines are retained; shared inventory, response, request and captain controls inherit the route palette. The printable inventory opts out via the existing Classic-only marker, and development-only demo routes and unrelated management pages remain excluded. No attendance, inventory, sign-in, email or roster logic changes.
