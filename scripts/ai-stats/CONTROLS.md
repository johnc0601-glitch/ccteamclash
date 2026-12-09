# Phase 5: Commissioner controls and shared budget

Office route: /office/ai-stats. All management requests verify an approved Commissioner profile on the server, including every mutation. The existing Office navigation includes the page. No public database access has been granted.

Install order in staging only:
1. Resolve schema gaps and install private-sync.sql; run private-sync.test.sql.
2. Install snapshot-reader.sql; run snapshot-reader.test.sql before gateway-controls changes the reader signature.
3. Install gateway-controls.sql; run gateway-controls.test.sql (rollback-only).
4. Build Next.js and verify approved Commissioner access, anonymous/captain denial, actual action redirects, disabled API/MCP, concurrency, UTC rollover, and cap enforcement. The new shared reader requires the six-argument RPC; deploy app and SQL together in staging.
5. Confirm scheduling, privacy/data review, official standings and historical reconciliation, protocol support, host abuse controls and spend settings before any production activation.

The release_ready flag is false by default, owner-controlled, and cannot be set through the Office. After all review gates pass, owner approval can set it to true. Environment switches AI_STATS_API_ENABLED and AI_STATS_MCP_ENABLED still apply independently; DB API and MCP switches are separately controlled. The refresh permission switch does not install a cron schedule. The disable-all action disables both data transports and scheduled refresh permission. It does not delete snapshots or change environment flags; purge cached HTTP responses for immediate withdrawal.

Default shared global caps: 500 uncached snapshot read attempts/day UTC; 30/minute; 50 MB/day of budget charged based on serialized DB response size. The byte counter saturates at the cap if the next payload would exceed it. Each accepted attempt counts regardless of reader result. A locked singleton row serializes data reads and accounting across server instances. API returns 429 for budget exhaustion; MCP returns a tool error. Limits can be adjusted by the database owner within schema bounds; no Office budget editing yet. No IP addresses or user identifiers are stored. Counts are not total site traffic, actual wire bytes, or hosting spend. CDN hits, rejected requests, MCP handshake/discovery, and overhead can still incur costs; a host-level rate limit and spend controls must be configured and verified before launch. Monitor contention and costs during staging.

No SQL has been installed, no public switch has been enabled, and tests/build have not been executed in staging. Prior schema blockers remain. 
