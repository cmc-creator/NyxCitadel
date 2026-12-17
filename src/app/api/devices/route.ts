import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { logAudit } from '@/lib/audit';

// Device push tokens from the NyxCitadel store apps. The app registers
// its Apple Push Notification token here after the user allows
// notifications, and the server sends compliance alerts to it through
// src/lib/notifications/push.ts. Tokens belong to the signed-in user and
// their facility, same scoping as everything else.

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id || !session.user.facilityId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const token = typeof body?.token === 'string' ? body.token.trim() : '';
  const platform = typeof body?.platform === 'string' ? body.platform.trim().toLowerCase() : '';

  if (!token || token.length > 512) {
    return NextResponse.json({ error: 'A device token is required.' }, { status: 400 });
  }
  if (platform !== 'ios' && platform !== 'android') {
    return NextResponse.json({ error: 'Platform must be ios or android.' }, { status: 400 });
  }

  // A token can move between accounts (shared device, reinstalled app),
  // so upsert on the token itself and re-point it at this user.
  const device = await prisma.deviceToken.upsert({
    where: { token },
    create: {
      userId: session.user.id,
      facilityId: session.user.facilityId,
      platform,
      token,
    },
    update: {
      userId: session.user.id,
      facilityId: session.user.facilityId,
      platform,
      lastSeenAt: new Date(),
    },
  });

  await logAudit({
    userId: session.user.id,
    action: 'REGISTER_DEVICE_TOKEN',
    entityType: 'DeviceToken',
    entityId: device.id,
    changes: { platform },
    req,
  });

  return NextResponse.json({ id: device.id }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const token = typeof body?.token === 'string' ? body.token.trim() : '';
  if (!token) {
    return NextResponse.json({ error: 'A device token is required.' }, { status: 400 });
  }

  await prisma.deviceToken.deleteMany({
    where: { token, userId: session.user.id },
  });

  return NextResponse.json({ ok: true });
}
