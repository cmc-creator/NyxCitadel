import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { getSetupStatus } from '@/lib/setup-status';

export async function GET() {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const status = await getSetupStatus(session.user.facilityId);
  return NextResponse.json(status);
}
