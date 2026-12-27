<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## Matchup previews

Before drafting, editing, implementing, or publishing any round or matchup preview, read `docs/AI_PREVIEW_PLAYBOOK.md` and `docs/MATCHUP_PREVIEW_STANDARD.md`. The playbook is the current Round 4-approved workflow and supersedes older layout examples. Verify fresh data and prior-season/current-season player coverage for each matchup; dated example players are not permanent selections. Publish link-only unless the commissioner expressly requests homepage placement.

## Website and app themes

Before any appearance or theme change, read `docs/THEME_DEVELOPMENT.md`, `docs/theme-contract.json` and `docs/website-themes.md`. Review the affected web and PWA surfaces listed there. Keep Classic and league logic unchanged, honor the existing route and management safeguards, update the contract when structure changes, and run `npm run test:theme-contract` plus `npm run test:appearance`. Report any unrun build/browser checks separately.
