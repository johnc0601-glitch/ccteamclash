# Phase 6: AI Stats Center

The public-facing documentation page is /stats/ai. It uses the existing site header, footer and theme tokens and is linked from /stats when AI_STATS_CENTER_ENABLED=true. The documentation-only JSON endpoint is /api/stats/guide. Neither page reads the database or makes AI API calls.

Set AI_STATS_CENTER_ENABLED=true only for an approved preview or release. It does not enable REST or MCP data access. Existing environment switches, release review and database controls still apply. The page distinguishes configured transport switches from verified accessibility.

The page includes the connection URLs, copy controls, six example questions, a reusable research prompt, all supported resources and filters, explanations of joins, counting doubles, structural points, historical coverage and CI, and links to the current official charter and CI page. The charter is not a complete historical rule archive.

Downloads use the existing bounded API and contain one page, not an entire season or the entire snapshot. Complete file export remains a separate feature. Avoid automatic prefetch of statistics downloads.

Staging checks: enable documentation only, verify navigation and guide JSON, confirm disabled REST/MCP remain disabled, test mobile and existing themes, clipboard fallback, and all links. Run StatsGuide.test.ts with the existing TypeScript test loader. No staging deployment or runtime test has been performed yet.
