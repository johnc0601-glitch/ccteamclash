import {OfficePage} from '@/components/commissioner/OfficePage';
import {manageGateway} from '@/services/aiStats/GatewayOfficeService';
import {PlayerReviewPanel} from './PlayerReviewPanel';
import {changeGateway} from './actions';

export const dynamic='force-dynamic';
const notices:Record<string,string>={
  saved:'Gateway settings saved.',refreshed:'A new private dataset revision was generated.',
  unchanged:'Dataset is already current.',busy:'A refresh is already running.',
  not_ready:'Activation blocked until the release review is complete.',
  unavailable:'Gateway operation unavailable. Check staging installation and access.',invalid:'Invalid operation.',
};
function time(value:string|null){return value?new Date(value).toLocaleString('en-US',{timeZone:'America/New_York',dateStyle:'medium',timeStyle:'short'})+' ET':'Not yet generated';}
function mb(value:number){return (value/1000000).toFixed(2)+' MB';}
export default async function GatewayOfficePage({searchParams}:{searchParams:Promise<{notice?:string;review_q?:string;review_status?:string;review_offset?:string;review_notice?:string}>}){
  const [state,query]=await Promise.all([manageGateway('status'),searchParams]);
  const apiEnv=process.env.AI_STATS_API_ENABLED==='true';
  const mcpEnv=process.env.AI_STATS_MCP_ENABLED==='true';
  const ready=!!state?.release_ready&&!!state?.revision;
  return <OfficePage sectionId="aiStats">
    <div className="ai-gateway-office">
    <style>{`\n      .ai-gateway-office { display:grid; gap:16px; min-width:0; }\n      .ai-gateway-office .office-module-frame { min-width:0; }\n      .ai-gateway-office .gateway-control { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px 16px; padding:12px 0; border-bottom:1px solid #8883; }\n      .ai-gateway-office .gateway-control strong { flex:1 1 180px; }\n      .ai-gateway-office button { appearance:none; display:inline-flex; align-items:center; justify-content:center; min-height:44px; max-width:100%; padding:10px 16px; border:1px solid #967419; border-radius:8px; background:#e9c55d; color:#211b0b; font-size:0.9rem; font-weight:700; line-height:1.3; text-align:center; cursor:pointer; }\n      .ai-gateway-office button:not(:disabled):hover { background:#f3d783; }\n      .ai-gateway-office button:disabled { background:#e2e4e7; color:#626872; border-color:#c2c6cc; opacity:1; cursor:not-allowed; }\n      .ai-gateway-office button:focus-visible, .ai-gateway-office input:focus-visible, .ai-gateway-office select:focus-visible { outline:3px solid #b58920; outline-offset:3px; }\n      .ai-gateway-office button[value="disable_all"] { border-color:#a84141; background:#fff1f1; color:#902727; margin-top:8px; }\n      .ai-gateway-office button[value="disable_all"]:hover { background:#f9dddd; }\n      .ai-gateway-office input:not([type="checkbox"]), .ai-gateway-office select { appearance:auto; border:1px solid #91969c; border-radius:6px; padding:8px 10px; min-height:44px; max-width:100%; color:#25282d; background:#fff; }\n      .ai-gateway-office input[type="checkbox"] { appearance:auto; width:20px; height:20px; accent-color:#b58920; vertical-align:middle; }\n      .ai-gateway-office #player-review { scroll-margin-top:140px; }\n      .ai-gateway-office #player-review th, .ai-gateway-office #player-review td { padding:8px; border-bottom:1px solid #8883; }\n      @media (max-width:600px) { .ai-gateway-office .gateway-control { align-items:stretch; flex-direction:column; } .ai-gateway-office .gateway-control strong { flex:auto; } .ai-gateway-office .gateway-control button, .ai-gateway-office button[value="disable_all"], .ai-gateway-office button[value="refresh"] { width:100%; } }\n    `}</style>
    {query.notice&&Object.hasOwn(notices,query.notice)&&<p role="status">{notices[query.notice]}</p>}
    {!state?<section className="office-module-frame"><h2>Gateway not configured</h2><p>Private snapshot and budget controls must be installed in this environment before use. Public access remains unavailable.</p></section>:<>
      <section className="office-module-frame">
        <h2>Access controls</h2>
        <p>{ready?'Release reviewed':'Release locked — complete the release and player privacy review before enabling public access.'}</p>
        {(!ready||!apiEnv||!mcpEnv)&&<p>Grey buttons are locked. API and MCP activation also require their deployment settings to be enabled.</p>}
        <form action={changeGateway} style={{display:'grid',gap:'0.75rem'}}>
          <div className="gateway-control"><strong>REST API: {apiEnv&&ready&&state.api_enabled?'Enabled':'Disabled'}</strong>{' '}
            <button name="action" value={state.api_enabled?'disable_api':'enable_api'} disabled={!state.api_enabled&&(!ready||!apiEnv)}>{state.api_enabled?'Disable API':'Enable API'}</button></div>
          <div className="gateway-control"><strong>MCP: {apiEnv&&mcpEnv&&ready&&state.api_enabled&&state.mcp_enabled?'Enabled':'Disabled'}</strong>{' '}
            <button name="action" value={state.mcp_enabled?'disable_mcp':'enable_mcp'} disabled={!state.mcp_enabled&&(!ready||!apiEnv||!mcpEnv||!state.api_enabled)}>{state.mcp_enabled?'Disable MCP':'Enable MCP'}</button></div>
          <div className="gateway-control"><strong>Scheduled refresh permission: {state.refresh_enabled?'Enabled':'Disabled'}</strong>{' '}
            <button name="action" value={state.refresh_enabled?'disable_refresh':'enable_refresh'}>{state.refresh_enabled?'Pause refresh':'Allow refresh'}</button></div>
          <button name="action" value="disable_all">Disable all gateway access and refresh</button>
        </form>
        <p>Scheduled refresh also requires a separately installed scheduler. Gateway data responses are not cached. Previously downloaded records cannot be recalled.</p>
      </section>
      <section className="office-module-frame">
        <h2>Dataset</h2>
        <dl><dt>Last generated</dt><dd>{time(state.generated_at)}</dd><dt>Last checked</dt><dd>{time(state.last_checked_at)}</dd><dt>Current revision</dt><dd>{state.revision?.slice(0,12)??'None'}</dd><dt>Previous revision</dt><dd>{state.previous_revision?.slice(0,12)??'None'}</dd></dl>
        <form action={changeGateway}><button name="action" value="refresh">Refresh private dataset</button></form>
      </section>
      <section className="office-module-frame">
        <h2>Usage and cost protection</h2>
        <p>UTC usage day: {state.usage_day}. Counts are gateway data reads, not all HTTP requests or hosting invoices.</p>
        <dl><dt>Daily requests</dt><dd>{state.requests} / {state.daily_limit}</dd><dt>REST reads</dt><dd>{state.api_requests}</dd><dt>MCP reads</dt><dd>{state.mcp_requests}</dd><dt>Response budget charged</dt><dd>{mb(state.bytes)} / {mb(state.byte_limit)}</dd><dt>Shared minute limit</dt><dd>{state.minute_limit} requests</dd></dl>
        <p>Limits apply across all users and both data transports. Protocol discovery, denied requests and platform overhead are not included. Hosting-level abuse controls are still required.</p>
      </section>
    </>}
    <PlayerReviewPanel query={query}/>
    </div>
  </OfficePage>;
}
