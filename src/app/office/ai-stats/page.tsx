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
    {query.notice&&Object.hasOwn(notices,query.notice)&&<p role="status">{notices[query.notice]}</p>}
    {!state?<section className="office-module-frame"><h2>Gateway not configured</h2><p>Private snapshot and budget controls must be installed in staging before use. Public access remains unavailable.</p></section>:<>
      <section className="office-module-frame">
        <h2>Access controls</h2>
        <p>{ready?'Release reviewed':'Release locked — staging and privacy review required.'}</p>
        <form action={changeGateway} style={{display:'grid',gap:'0.75rem'}}>
          <div><strong>REST API: {apiEnv&&ready&&state.api_enabled?'Enabled':'Disabled'}</strong>{' '}
            <button name="action" value={state.api_enabled?'disable_api':'enable_api'} disabled={!state.api_enabled&&(!ready||!apiEnv)}>{state.api_enabled?'Disable API':'Enable API'}</button></div>
          <div><strong>MCP: {apiEnv&&mcpEnv&&ready&&state.api_enabled&&state.mcp_enabled?'Enabled':'Disabled'}</strong>{' '}
            <button name="action" value={state.mcp_enabled?'disable_mcp':'enable_mcp'} disabled={!state.mcp_enabled&&(!ready||!apiEnv||!mcpEnv||!state.api_enabled)}>{state.mcp_enabled?'Disable MCP':'Enable MCP'}</button></div>
          <div><strong>Scheduled refresh permission: {state.refresh_enabled?'Enabled':'Disabled'}</strong>{' '}
            <button name="action" value={state.refresh_enabled?'disable_refresh':'enable_refresh'}>{state.refresh_enabled?'Pause refresh':'Allow refresh'}</button></div>
          <button name="action" value="disable_all">Disable all gateway access and refresh</button>
        </form>
        <p>Scheduled refresh also requires a separately installed scheduler. Cached API responses can remain available for up to 60 seconds; privacy withdrawals require cache purge.</p>
      </section>
      <section className="office-module-frame">
        <h2>Dataset</h2>
        <dl><dt>Last generated</dt><dd>{time(state.generated_at)}</dd><dt>Last checked</dt><dd>{time(state.last_checked_at)}</dd><dt>Current revision</dt><dd>{state.revision?.slice(0,12)??'None'}</dd><dt>Previous revision</dt><dd>{state.previous_revision?.slice(0,12)??'None'}</dd></dl>
        <form action={changeGateway}><button name="action" value="refresh">Refresh private dataset</button></form>
      </section>
      <section className="office-module-frame">
        <h2>Usage and cost protection</h2>
        <p>UTC usage day: {state.usage_day}. Counts are uncached data reads, not all HTTP requests or hosting invoices.</p>
        <dl><dt>Daily requests</dt><dd>{state.requests} / {state.daily_limit}</dd><dt>REST reads</dt><dd>{state.api_requests}</dd><dt>MCP reads</dt><dd>{state.mcp_requests}</dd><dt>Response budget charged</dt><dd>{mb(state.bytes)} / {mb(state.byte_limit)}</dd><dt>Shared minute limit</dt><dd>{state.minute_limit} requests</dd></dl>
        <p>Limits apply across all users and both data transports. CDN cache hits, protocol discovery, denied requests and platform overhead are not included. Hosting-level abuse controls are still required.</p>
      </section>
    </>}
    <PlayerReviewPanel query={query}/>
  </OfficePage>;
}
