# AI theme development playbook

Read this before adding, editing, or reviewing any CCTeamClash theme. The theme is an appearance layer, not a separate app. Use the current repository as the source of truth. The companion [theme contract](theme-contract.json) is the machine-readable review inventory. The [existing implementation guide](website-themes.md) documents the token contract and 86 Clash example.

## 1. Classify the request

- **Small change:** adjust the requested visual component and its alternate theme CSS only. Review shared component usage on both website and installed app. Do not redesign unrelated pages.
- **New complete theme:** register a theme and review every themed surface in the contract. Mark each surface as inherited, changed, or blocked; inheritance is a decision, not proof of testing.
- **Shared infrastructure:** only refactor generic tokens, icon switches, asset mapping or the controller if it reduces future theme work. Check all existing themes and Classic.
- **Route policy change:** require explicit approval before expanding themes into excluded pages. Do not modify authentication, permissions, roster controls or league logic.

## 2. Design specification before programming

Record theme ID/name, era or visual references, palette (surface/text/accents/semantic states), headline/UI/numeric/body font roles, header treatment, corners/borders/shadows, scoreboards, official team logo policy, trophy/weather/navigation icon policy and mobile behavior. Use a readable body font and contrast-tested foreground/background pairs. For 86 Clash editorial copy, preserve the approved compact terminal typography (19px mobile, 21px desktop), muted cream, cyan headings, gold player labels and lavender notes. Inspect route-level CSS and inline styles for font overrides; verify the computed font and size in a browser. Keep a recognizable league logo and CCTEAMCLASH as the primary name in alternate headers; edition/year identifiers are secondary. Avoid duplicate edition wordmarks on the same screen. Determine whether artwork is necessary; never silently replace team identity or use third-party assets without appropriate rights. Keep local font licenses with assets.

## 3. Implementation sequence

1. Read the current registry, controller, root layout, shared tokens, Classic cascade and existing theme CSS. Read the relevant component files in theme-contract.json. Confirm actual routes and component usage from source.
2. For a new theme, add its ID/label to THEME_REGISTRY; Classic remains default with no data-cc-theme attribute. Keep the one controller and selector; do not make theme-specific copies of pages.
3. Add a stylesheet after appearance-tokens.css. Scope every alternate rule to its exact html[data-cc-theme="theme-id"] (CSS modules use :global). Reuse semantic tokens; provide fallbacks. Prefer shared components with theme tokens or CSS-controlled decorative variants rather than rewriting TSX logic.
4. If using local assets, place under public/themes/<theme-id>/; list styles and assets in the contract. Preserve original team logos, historical art and database records. If a team has no alternate artwork, show its Classic badge/initials. Use currentColor for navigation when appropriate, aria-hidden for decorative icons and preserve accessible names.
5. Review both desktop/mobile website and PWA. The dedicated app is NEXT_PUBLIC_APP_SURFACE=true and uses separate Home/Team/Matchday/League/Profile components and fixed bottom navigation. Do not assume a desktop CSS change affects the app.
6. Keep account settings Classic and retain theme selection under Me (app) or My Profile / Sign in (website), at /account. Also provide the shared selector in the website mobile navigation's League group, directly after Bring the Clash, and the desktop Change Theme dropdown. Keep desktop My Profile visible; group secondary public links in League and role-gated links in Tools without changing access rules. Keep the preference available to signed-out visitors as well as members, even on Classic-only routes where it is saved for supported pages. Do not add selectors to homepage content, the League hub or footer. Preferences are origin-local cc-appearance; the 2026 holiday launch also tracks a device-local override marker. Preserve the approved route allowlist and explicit Classic-only print marker. Unknown routes default to Classic.
7. Update this inventory and relevant docs when the page/component map, tokens or assets change. If hardcoded legacy styles require localized overrides, document why and scope them narrowly.

## 4. Surface coverage

Read groups in theme-contract.json. Inspect shell/header/menu/footer, Home/Clash Pulse, Schedule, Matchday (upcoming/live/final/postponed), Challenge (picks and results), Standings/Stats, Player Search and expanded player cards, Teams, editorial pages and League hub. Inspect captain tools, roster management, preparation, print worksheets, account theme selection and excluded-route fallback. For each group, report inherited/modified, files changed, and verification status. A theme is not complete merely because its homepage looks good.

## 5. Non-negotiable boundaries

Theme changes must not alter league rules, scoring, CI, standings/tiebreakers, odds, team roster/availability, potluck responses, database, auth, access or Matchday deadlines. Captain Home, scouting, Matchday management and preparation support the selected theme; Office, clubhouse, account management and other excluded routes remain Classic. Explicit print worksheets suppress the theme without forgetting the preference. Preserve original team-logo upload previews. Never move routes into the public allowlist just to make a screenshot look themed. No secret handling or production deployment without release authorization.

## 6. Verification and release

Run:
- npm run test:theme-contract — inventory completeness, file/asset existence, registry and CSS import checks.
- npm run test:appearance — runtime policy and preference resolution tests.
- npm run lint and npm run build (with appropriate local environment).

Browser checks are separate: narrow phones 320/360/390px, tablet 768px, laptop 1024px, desktop 1440px; website and app; opt in, refresh, switch to Classic, cross-tab update, invalid saved preference, navigate into/out of management. Run the staging browser smoke for the visible account theme selector, both theme choices and preference persistence on Home. Streamed redirects can briefly retain hidden DOM; locate visible sign-in controls rather than counting hidden copies as an active login form. Inspect scroll and sticky header overlap, bottom nav/safe area, touch targets, overflow, font loading, readable long articles, fractional numbers, focus, contrast, reduced motion and offline behavior. Confirm all eight logos and every condition icon if customized. Capture screenshots for key views. Verify no changes to Classic layout or interactions. Static checks are not browser tests; do not claim success for commands or screens you did not run.

Check the latest main head before publishing and preserve concurrent changes. Use a branch and merge only within the user's approved release scope. Verify the actual deployed commit on the correct ccteamclash Vercel project when authorized; distinguish code committed, build passed, deployed and visually tested. Do not repeatedly retry a blocked deployment.

## 7. Handoff

Record the theme ID, scope, files touched, assets/licenses added, tests actually executed and results, remaining browser checks, commit/branch, and deployment state. For a subsequent AI, start with AGENTS.md and this playbook rather than re-discovering the entire codebase. If the inventory is stale, fix it from source before proceeding.

## 8. Shared semantic styling (December 2026)

For new themes use the registry `styleSystem: 'semantic'` option. The controller adds `data-cc-semantic-theme="true"` only for the effective appearance on supported routes; Classic and existing 86 Clash retain the legacy system during migration. The marker is removed together with the theme on excluded routes and explicit print views. The central aliases and shared typography/component rules live in `src/app/appearance-tokens.css`. Define the palette and font roles in the theme stylesheet, not in page-specific theme blocks. New components use the shared semantic tokens or optional `data-cc-type` (display/body/ui/label/numeric) and `data-cc-surface="card"` markers. Legacy components should use `var(--cc-semantic-ROLE, existingValue)` so their original styles remain intact until a theme opts in. Do not blindly substitute hex values used for team logos, status colors, photos, icons or team gradients. Migrate a shared component once, then verify all themes. Existing 86 artwork and distinctive arcade treatments remain intentional exceptions. Christmas-specific header/footer artwork remains in its theme stylesheet. Matchday route-local palettes must use root-computed semantic aliases rather than redefining the theme palette. This is an incremental migration: static contract checks are not a substitute for computed-style comparison in browsers, and legacy declarations remain until verified. No production deployment is authorized by this migration.

Shared semantic migration follow-up: generic component CSS uses `html[data-cc-semantic-theme="true"]` rather than a specific theme ID. Home hero, PWA dashboard, Challenge, Matchday root, hero and final board are now shared semantic consumers. Matchday typography and route palette inherit the central variables; team colors remain independent. Captain hub and archive controls retain legacy CSS values as fallbacks. Header/footer artwork stays in the individual theme stylesheet. New theme additions should not copy these component rules. Check contrast and exact visual appearance in the browser before enabling the semantic style system for a legacy theme.

## 9. Seasonal default policy

The normal default is Classic. A one-time seasonal window in the registry runs from December 12, 2026 at 00:00 EST to January 6, 2027 at 00:00 EST (end exclusive). The holiday launch temporarily supersedes pre-existing device preferences so returning visitors see Christmas automatically. Choosing any theme from the updated selector records a device-local seasonal override and takes effect immediately. At expiration, unchanged prior preferences resume, while choices made during the holiday persist (including manually selected Christmas). Automatic removes the saved override rather than persisting a seasonal choice. The shared controller re-evaluates at boundaries, on focus, visibility, page restoration and storage events; server hydration starts from a stable Classic snapshot. No annual repetition, database changes or scheduled deploys are required. Existing route and print safeguards are unchanged. Verify browser behavior at both time boundaries and after cross-tab preference changes before release.
