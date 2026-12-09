# Optimized archive downloads

Install archive-chunks.sql after gateway-controls.sql. Staging migration installed and rollback-only archive-chunks.test.sql passed. No production installation.

The complete download now calls /api/stats/v1/archive?index=0, then successive indexes with the exact revision. Each chunk contains 750,000 raw bytes (or fewer on the final chunk), base64 encoded for safe transport across UTF-8 character boundaries. The client verifies revision, manifest, length, SHA-256 and allowed resources before saving the complete JSON. The 25 MB archive ceiling prevents excessive browser memory. Individual resource pagination is unchanged; the original page assembler remains available in code and tested.

The archive uses the existing release gate, API enable switch and shared request/byte budget. The private archive function is not executable by anonymous/authenticated/service roles directly. MCP cannot request archive chunks. No new storage service, public bucket, or subscription is required. Base64 adds approximately one third to transferred bytes; the existing byte budget charges the encoded DB response. Archive responses are not cached. The actual application build and browser integration remain necessary. The owner must approve public fields before enabling the release gate.

The independent MCP SDK fixture-based smoke test passed in GitHub run 48338489178. Actual hosted ChatGPT/Claude connection is still untested.