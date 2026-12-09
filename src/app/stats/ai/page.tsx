import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {Footer,SiteHeader} from '@/components/SiteHeader';
import {analysisNotes,exampleQuestions,resourceDescriptions,researchPrompt,statsGuide} from '@/services/aiStats/StatsGuide';
import {filtersByResource} from '@/services/aiStats/StatsRequest';
import {CopyValue} from './CopyValue';
import {DownloadDataset} from './DownloadDataset';
import styles from './AiStats.module.css';

export const dynamic='force-dynamic';
export const metadata:Metadata={
  title:'AI Stats Center | CCTeamClash',
  description:'Research Coastal Carolina Team Clash with official league records, a read-only API and compatible AI tools.',
  alternates:{canonical:'/stats/ai'},
};
export default function AiStatsPage(){
  if(process.env.AI_STATS_CENTER_ENABLED!=='true')notFound();
  const apiConfigured=process.env.AI_STATS_API_ENABLED==='true';
  const mcpConfigured=apiConfigured&&process.env.AI_STATS_MCP_ENABLED==='true';
  return <>
    <SiteHeader/>
    <main className={`shell page-shell ${styles.page}`}>
      <Link className={styles.back} href="/stats">← Player statistics</Link>
      <header className={styles.hero}>
        <span className="eyebrow">Official league data</span>
        <h1>AI Stats Center</h1>
        <p>Explore the Clash your way. Use your own AI to research players, discover trends and build statistics from published league records.</p>
        <div className={styles.tags}><span>Read-only</span><span>Official source records</span><span>No league account required for public access</span></div>
      </header>
      <section className={styles.section}>
        <h2>Connect your AI</h2>
        <p>Use a compatible AI client that supports remote MCP servers, or use the JSON API. Your AI provider may require a supported plan or configuration; CCTeamClash does not provide AI processing.</p>
        <div className={styles.grid}>
          <article className={styles.card}>
            <h3>MCP connection</h3>
            <p>In your AI client's connector settings, add a custom remote MCP server using the URL below. Discover the available statistics tools, then ask your question.</p>
            <CopyValue value={statsGuide.mcp_url} label="Copy MCP URL"/>
            <small>{mcpConfigured?'Connection configured; access still depends on the commissioner release gate and client compatibility.':'Connection not enabled in this deployment.'}</small>
          </article>
          <article className={styles.card}>
            <h3>Stats API</h3>
            <p>Open the directory to discover datasets, permitted filters and record counts. Requests return JSON. Save a page with <code>download=1</code>.</p>
            <CopyValue value={statsGuide.api_base} label="Copy API URL"/>
            {apiConfigured?<Link className={styles.link} prefetch={false} href="/api/stats/v1">Check API directory →</Link>:<small>API not enabled in this deployment.</small>}
          </article>
        </div>
        <p className={styles.note}>If the API is unavailable, the gateway may be disabled or at its shared request limit. A connection URL alone does not confirm access.</p>
      </section>
      <section className={styles.section}>
        <h2>What would you like to know?</h2>
        <div className={styles.grid}>{exampleQuestions.map(question=><article className={styles.question} key={question}><CopyValue value={question} label="Copy question"/></article>)}</div>
        <h3>Suggested research instructions</h3>
        <CopyValue value={researchPrompt} label="Copy research prompt"/>
      </section>
      <section className={styles.section}>
        <h2>Data directory</h2>
        {apiConfigured&&<DownloadDataset/>}
        <p>These are the supported resource types. The live directory reports the actual snapshot revision, date and record counts.</p>
        <Link className={styles.link} href="/api/stats/guide">Machine-readable data guide (JSON) →</Link>
        <div className={styles.directory}>
          {Object.entries(filtersByResource).map(([resource,filters])=><article className={styles.resource} key={resource}>
            <h3><code>{resource}</code></h3>
            <p>{resourceDescriptions[resource as keyof typeof filtersByResource]}</p>
            <small>Filters: {filters.join(', ')}</small>
            {apiConfigured&&<Link className={styles.link} prefetch={false} href={`/api/stats/v1/${resource}?limit=100&download=1`}>Download first page →</Link>}
          </article>)}
        </div>
        <p>For additional pages, use the returned <code>next_offset</code> and the same <code>revision</code>. Do not combine revisions. Individual resource links download the first page. The complete dataset button retrieves a compact set of archive chunks from one revision and verifies the checksum before saving.</p>
      </section>
      <section className={styles.section}>
        <h2>Understand the data</h2>
        <div className={styles.directory}>{analysisNotes.map(note=><article className={styles.resource} key={note.title}><h3>{note.title}</h3><p>{note.text}</p></article>)}</div>
        <div className={styles.tags}><Link href="/rules">League charter →</Link><Link href="/clash-index">How CI works →</Link></div>
      </section>
      <section className={styles.section}>
        <h2>Research, not official rulings</h2>
        <p>AI-generated interpretations are independent analysis, not official league standings or rulings. Check the source records and applicable rules. Private attendance, contact information, accounts and commissioner tools are outside this gateway.</p>
      </section>
    </main>
    <Footer/>
  </>;
}
