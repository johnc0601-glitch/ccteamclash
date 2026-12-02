import {NextResponse} from 'next/server';
import {getNotificationPilotAccount} from '@/services/notifications/NotificationPilot';

export const dynamic = 'force-dynamic';

export async function GET() {
  const account=await getNotificationPilotAccount();
  if(!account)return NextResponse.json({enabled:false},{status:403,headers:{'Cache-Control':'no-store'}});
  const {data, error} = await (account.db as any)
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
