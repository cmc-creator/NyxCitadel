import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { logAudit } from '@/lib/audit';
import { getSmtpReadiness, sendEmail } from '@/lib/email';
import { createInvite, inviteLink, listPendingInvites, revokeInvite } from '@/lib/invites';
import type { UserRole } from '@prisma/client';

const VALID_ROLES: UserRole[] = [
  'ADMIN',
  'COMPLIANCE_OFFICER',
  'RISK_MANAGER',
  'EM_COORDINATOR',
  'QUALITY',
  'EDUCATION',
  'STAFF',
  'READ_ONLY',
];

function isAdmin(role?: string | null) {
  return role === 'ADMIN' || role === 'SUPER_ADMIN';
}

function baseUrl(req: NextRequest) {
  return (
    process.env.NEXTAUTH_URL ??
    process.env.NEXT_PUBLIC_APP_URL ??
    req.nextUrl.origin
  );
}

async function trySendInviteEmail(to: string, link: string, facilityName: string) {
  const readiness = getSmtpReadiness();
  if (!readiness.ok) return { sent: false as const, reason: 'not-configured' as const };
  try {
    await sendEmail({
      to,
      subject: `You are invited to join ${facilityName} on NyxCitadel`,
      html: `<p>You have been invited to join <strong>${facilityName}</strong> on NyxCitadel.</p><p><a href="${link}">Accept your invite</a></p><p>This link expires in 7 days. If you were not expecting this invite, you can ignore this email.</p>`,
    });
    return { sent: true as const, reason: null };
  } catch {
    return { sent: false as const, reason: 'send-failed' as const };
  }
}

// GET /api/users/invites - pending invites for this facility
export async function GET() {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!isAdmin(session.user.role)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const invites = await listPendingInvites(session.user.facilityId);
  const emailReady = getSmtpReadiness().ok;
  return NextResponse.json({ invites, emailReady });
}

// POST /api/users/invites - create (or resend) an invite
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!isAdmin(session.user.role)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = (await req.json().catch(() => ({}))) as { email?: string; role?: string };
  const email = (body.email ?? '').trim().toLowerCase();
  const role = (body.role ?? 'STAFF') as UserRole;

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'A valid email address is required.' }, { status: 400 });
  }
  if (!VALID_ROLES.includes(role)) {
    return NextResponse.json({ error: 'Unknown role.' }, { status: 400 });
  }

  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    return NextResponse.json(
      { error: 'That email already belongs to a NyxCitadel user. Invites are for new team members.' },
      { status: 409 },
    );
  }

  const facility = await prisma.facility.findUnique({
    where: { id: session.user.facilityId },
    select: { name: true },
  });

  const invite = await createInvite(session.user.facilityId, email, role);
  const link = inviteLink(baseUrl(req), invite.token);
  const emailResult = await trySendInviteEmail(email, link, facility?.name ?? 'your facility');

  await logAudit({ userId: session.user.id, action: 'CREATE', entityType: 'TeamInvite', entityId: email, req });

  return NextResponse.json(
    {
      email,
      role,
      expires: invite.expires.toISOString(),
      inviteLink: link,
      emailSent: emailResult.sent,
      emailNote: emailResult.sent
        ? 'Invite email sent.'
        : 'Email sending is off for Citadel right now, so no email was sent. Copy the invite link and send it to your team member yourself.',
    },
    { status: 201 },
  );
}

// DELETE /api/users/invites?email=..&role=.. - revoke a pending invite
export async function DELETE(req: NextRequest) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!isAdmin(session.user.role)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const email = req.nextUrl.searchParams.get('email') ?? '';
  const role = req.nextUrl.searchParams.get('role') ?? '';
  if (!email || !role) return NextResponse.json({ error: 'Missing email or role.' }, { status: 400 });

  const revoked = await revokeInvite(session.user.facilityId, email, role);
  if (!revoked) return NextResponse.json({ error: 'Invite not found.' }, { status: 404 });
  await logAudit({ userId: session.user.id, action: 'DELETE', entityType: 'TeamInvite', entityId: email, req });
  return NextResponse.json({ ok: true });
}
