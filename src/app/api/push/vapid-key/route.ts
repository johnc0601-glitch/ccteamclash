import {NextResponse} from 'next/server';
import {createClient} from '@/lib/supabase/server';
import {preparationEnabled} from '@/services/matches/MatchdayPreparationStore';

export const dynamic = 'force-dynamic';

export async function GET() {
  if(!preparationEnabled()||process.env.MATCHDAY_PUSH_PILOT!=='true')return NextResponse.json({enabled:false},{status:503,headers:{'Cache-Control':'no-store'}});
  const supabase = await createClient();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user)return NextResponse.json({enabled:false},{status:401});
  const {data, error} = await (supabase as any)
    .from('launch_push_config')
    .select('public_key,enabled')
    .eq('id', 'default')
    .maybeSingle();

  const publicKey = typeof data?.public_key === 'string' ? data.public_key.trim() : '';
  if (error || !data?.enabled || !publicKey) {
    return NextResponse.json(
      {enabled: false},
      {status: 503, headers: {'Cache-Control': 'no-store'}},
    );
  }

  return NextResponse.json(
    {enabled: true, publicKey},
    {headers: {'Cache-Control': 'no-store'}},
  );
}
