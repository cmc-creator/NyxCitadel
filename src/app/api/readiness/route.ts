import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { getRecordsReadiness } from '@/lib/readiness-records';

export async function GET() {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const readiness = await getRecordsReadiness(session.user.facilityId);
  return NextResponse.json(readiness);
}
