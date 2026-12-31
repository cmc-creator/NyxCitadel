import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { consumeInvite, findInviteByToken } from '@/lib/invites';
import { userCapReached } from '@/lib/plan-limits';

// Public invite acceptance. The token is the credential: it is single-use,
// expires in 7 days, and names the facility and role chosen by the admin
// who created it. Accepting creates the user account; it can never create
// a facility or elevate an existing account.

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token') ?? '';
  const invite = await findInviteByToken(token);
  if (!invite) {
    return NextResponse.json({ error: 'This invite link is invalid or has expired.' }, { status: 404 });
  }
  const facility = await prisma.facility.findUnique({
    where: { id: invite.facilityId },
    select: { name: true },
  });
  if (!facility) {
    return NextResponse.json({ error: 'This invite link is invalid or has expired.' }, { status: 404 });
  }
  return NextResponse.json({ email: invite.email, role: invite.role, facilityName: facility.name });
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as {
    token?: string;
    name?: string;
    password?: string;
  };
  const token = body.token ?? '';
  const name = (body.name ?? '').trim();
  const password = body.password ?? '';

  if (!name) return NextResponse.json({ error: 'Your name is required.' }, { status: 400 });
  if (password.length < 10) {
    return NextResponse.json({ error: 'Choose a password of at least 10 characters.' }, { status: 400 });
  }

  const invite = await findInviteByToken(token);
  if (!invite) {
    return NextResponse.json({ error: 'This invite link is invalid or has expired.' }, { status: 404 });
  }

  const existingUser = await prisma.user.findUnique({ where: { email: invite.email } });
  if (existingUser) {
    return NextResponse.json(
      { error: 'That email already has a NyxCitadel account. Sign in instead.' },
      { status: 409 },
    );
  }

  const cap = await userCapReached(invite.facilityId);
  if (cap !== null) {
    return NextResponse.json(
      { error: `This facility has reached its plan limit of ${cap} users. Ask the facility admin to make room, then use a fresh invite link.` },
      { status: 403 },
    );
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: {
      email: invite.email,
      name,
      passwordHash,
      role: invite.role,
      facilityId: invite.facilityId,
      isActive: true,
    },
  });

  await consumeInvite(token);
  return NextResponse.json({ ok: true, userId: user.id }, { status: 201 });
}
