import {createMcpTransport} from '@/services/aiStats/StatsMcpTransport';
import {readStatsSnapshot} from '@/services/aiStats/StatsSnapshotReader';

export const runtime='nodejs';
export const dynamic='force-dynamic';
const transport=createMcpTransport(parsed=>readStatsSnapshot(parsed,'mcp'),()=>process.env.AI_STATS_API_ENABLED==='true'&&process.env.AI_STATS_MCP_ENABLED==='true');
export const POST=transport.POST;
export const GET=transport.GET;
export const DELETE=transport.DELETE;
