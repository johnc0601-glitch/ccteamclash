# Phase 4: MCP connection (disabled)

Proposed remote endpoint: https://ccteamclash.com/mcp

This dependency-free first implementation targets Streamable HTTP with JSON responses and initialization-based MCP revisions 2025-03-26, 2025-06-18 and 2025-11-25. It is stateless: no session IDs, SSE streams, background work, model calls, or private database queries. GET and DELETE return 405 when enabled. The 2026-07-28 per-request-metadata protocol is not implemented yet; modern-only clients cannot connect. Test compatibility and add modern support before broad launch. See https://modelcontextprotocol.io/specification/2025-11-25/basic/transports and https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning.

## Tools

- get_stats_directory: list resources, available filters, counts and current revision.
- search_players: resolve a public player name to an ID; optionally filter by current team.
- get_stats_records: retrieve any allowlisted resource with its declared filters and pagination. Use the directory for discovery, then independently compute desired statistics. Current contest rows represent contests; participant rows represent players. Historical matchup rows represent individual players. Structural points must not be added again to official published team totals.

All calls use the same shared server-only StatsSnapshotReader as the REST API. Tool requests are capped at 100 records (default 50), 250 KB serialized dataset text, and 16 KB HTTP input. No arbitrary SQL or mutation tools. Only explicitly permitted browser origins are allowed; server-to-server requests without Origin are accepted. MCP POST responses are not publicly cached. Rate limiting and global budget controls must be implemented before activation; response size alone is not protection against repeated requests.

Three switches must permit data access: AI_STATS_API_ENABLED=true, AI_STATS_MCP_ENABLED=true, and the private DB api_enabled flag. Keep all disabled pending privacy, staging schema reconciliation, role tests, hosting review and traffic control. An enabled transport can advertise tool descriptions even if the DB data gate is off; no snapshot records are returned in that case.

## Verify on staging

    node --loader ./scripts/ts-paths-loader.mjs --test src/services/aiStats/StatsMcp.test.ts src/services/aiStats/StatsRequest.test.ts

Run a full Next build. Verify disabled 404, invalid Origin 403, large payload 413, invalid media 415/406, initialization, notifications, tools/list and tools/call with the official MCP Inspector or equivalent client. Verify revision conflict, DB disabled behavior, unknown tool/field rejection, and concurrent traffic limits. Test actual ChatGPT/Claude clients with supported account configuration; neither is confirmed compatible yet. No paid AI API is required on the league side.

Before public release, add rules and data dictionary, full approved dataset export, modern protocol support, commissioner controls, shared global request limits and observability. The source branch has regression tests; they have not been run in the real repository environment.
