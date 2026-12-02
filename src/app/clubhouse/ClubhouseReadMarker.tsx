'use client';

import {useEffect} from 'react';
import {createClient} from '@/lib/supabase/client';

type Props = {
  profileId: string;
  seasonId: string;
  teamId: string;
  readThrough: string;
  pollRevision?:string;
};

export function ClubhouseReadMarker({profileId, seasonId, teamId, readThrough,pollRevision}: Props) {
  useEffect(() => {
    const supabase = createClient();
    const db = supabase as any;
    let cancelled = false;

    // Insert a missing cursor, then only advance it. An older tab must not
    // overwrite the newer cursor when a player returns to the Clubhouse.
    void (async()=>{
      const row={profile_id:profileId,season_id:seasonId,team_id:teamId,last_read_at:readThrough};
      const inserted=await db.from('launch_clubhouse_reads').upsert(row,{onConflict:'profile_id,season_id,team_id',ignoreDuplicates:true});
      if(cancelled||inserted.error)return;
      const advanced=await db.from('launch_clubhouse_reads').update({last_read_at:readThrough}).eq('profile_id',profileId).eq('season_id',seasonId).eq('team_id',teamId).lt('last_read_at',readThrough);
      if(!cancelled&&!advanced.error)window.dispatchEvent(new Event('clubhouse-read'));
    })().catch(()=>undefined);

    return () => {
      cancelled = true;
    };
  }, [profileId, readThrough, seasonId, teamId]);

  useEffect(()=>{
    if(pollRevision!==undefined)window.dispatchEvent(new Event('clubhouse-read'));
  },[pollRevision]);

  return null;
}
