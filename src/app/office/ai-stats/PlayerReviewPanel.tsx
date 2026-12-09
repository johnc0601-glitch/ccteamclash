import {listReview} from '@/services/aiStats/DisclosureOfficeService';
import {changePlayerReview} from './actions';
import Link from 'next/link';

const notices:Record<string,string>={ok:'Review saved. Gateway access has been locked and old snapshots cleared. Refresh the private dataset before release review.',invalid:'Select 1–20 players and confirm the review. Youth permission reviews must be individual.',ineligible:'A selected player has no eligible published competitive record.',forbidden:'Commissioner approval is required.',unavailable:'Review could not be saved.'};
export async function PlayerReviewPanel({query}:{query:{review_q?:string;review_status?:string;review_offset?:string;review_notice?:string}}){
  const q=typeof query.review_q==='string'?query.review_q.slice(0,80):'';
  const status=query.review_status==='approved'||query.review_status==='all'?query.review_status:'pending';
  const offset=typeof query.review_offset==='string'&&/^\d{1,5}$/.test(query.review_offset)?Math.min(10000,Number(query.review_offset)):0;
  const data=await listReview(q,status,offset);
  function href(n:number){return '/office/ai-stats?'+new URLSearchParams({review_q:q,review_status:status,review_offset:String(n)})+'#player-review';}
  return <section className="office-module-frame" id="player-review">
    <h2>Player disclosure review</h2>
    <p>Approve only players whose eligibility and disclosure permission you have reviewed. No age is inferred from league records. Youth permission requires a separate individual review.</p>
    {query.review_notice&&Object.hasOwn(notices,query.review_notice)&&<p role="status">{notices[query.review_notice]}</p>}
    {!data?<p>Review service unavailable. Confirm staging installation and commissioner access.</p>:<>
      <form method="get" action="/office/ai-stats" style={{display:'flex',gap:'0.5rem',flexWrap:'wrap'}}>
        <label>Player or team <input name="review_q" defaultValue={q} maxLength={80}/></label>
        <label>Status <select name="review_status" defaultValue={status}><option value="pending">Awaiting review</option><option value="approved">Approved</option><option value="all">All eligible</option></select></label>
        <button type="submit">Search</button>
      </form>
      <p>{data.total} matching players. Select up to 20 reviewed players. No selections are automatic.</p>
      <form action={changePlayerReview} style={{display:'grid',gap:'0.75rem'}}>
        <div style={{overflowX:'auto'}}><table style={{width:'100%',textAlign:'left'}}><thead><tr><th>Select</th><th>Player</th><th>Team</th><th>Competitive records</th><th>Review</th></tr></thead>
        <tbody>{data.items.map(row=><tr key={row.id}><td><input type="checkbox" name="player_id" value={row.id} aria-label={'Select '+row.name}/></td><td>{row.name}</td><td>{row.team??'Historical / no current team'}</td><td>{row.records}</td><td>{row.review_basis==='adult_reviewed'?'Adult reviewed':row.review_basis==='youth_permission_reviewed'?'Youth permission reviewed':'Pending'}</td></tr>)}</tbody></table></div>
        {data.items.length===0&&<p>No matching eligible players.</p>}
        <label>Review action <select name="review_action" required defaultValue=""><option value="" disabled>Choose action</option><option value="adult_reviewed">Approve reviewed adults</option><option value="youth_permission_reviewed">Approve one youth with reviewed permission</option><option value="withdraw">Withdraw approval</option></select></label>
        <label><input type="checkbox" name="attested" value="yes" required/> I confirm the selected action is appropriate for every selected player. For approvals I have reviewed age and disclosure permission; I understand changing approvals locks the gateway and clears snapshots.</label>
        <button disabled={!data.items.length} type="submit">Save selected reviews</button>
      </form>
      <nav aria-label="Player review pages" style={{display:'flex',gap:'1rem'}}>{offset>0&&<Link href={href(Math.max(0,offset-30))} prefetch={false}>Previous</Link>}{offset+30<data.total&&<Link href={href(offset+30)} prefetch={false}>Next</Link>}</nav>
    </>}
  </section>;
}
