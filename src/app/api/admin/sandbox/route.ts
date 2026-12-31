import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { logAudit } from '@/lib/audit';
import {
  SANDBOX_NAME,
  accountRootIdFor,
  deleteSandboxFacility,
  isSandboxFacility,
  listSandboxesForAccount,
  sandboxCounts,
  seedSandboxContent,
} from '@/lib/sandbox';

// Admin-gated prospect sandbox management.
//
// POST   - create a sample sandbox facility for this account and seed it
// GET    - list this account's sandboxes with record counts
// DELETE - remove a sandbox facility and everything inside it
//
// There is deliberately no public or unauthenticated way to create a
// sandbox. Sample content lives only inside the sandbox facility.

function isAdmin(role?: string | null) {
  return role === 'ADMIN' || role === 'SUPER_ADMIN';
}

export async function GET() {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!isAdmin(session.user.role)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const rootId = await accountRootIdFor(session.user.facilityId);
  const sandboxes = await listSandboxesForAccount(rootId, session.user.facilityId);

  const withCounts = await Promise.all(
    sandboxes.map(async (s) => ({ ...s, counts: await sandboxCounts(s.id) })),
  );
  return NextResponse.json(withCounts);
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!isAdmin(session.user.role)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const rootId = await accountRootIdFor(session.user.facilityId);
  const existing = await listSandboxesForAccount(rootId, session.user.facilityId);
  if (existing.length > 0) {
    return NextResponse.json(
      { error: 'A sample sandbox already exists for this account. Delete it before creating another.', sandbox: existing[0] },
      { status: 409 },
    );
  }

  const home = await prisma.facility.findUnique({
    where: { id: session.user.facilityId },
    select: { city: true, state: true },
  });

  const sandbox = await prisma.facility.create({
    data: {
      name: SANDBOX_NAME,
      shortName: 'Sample',
      city: home?.city ?? null,
      state: home?.state ?? 'AZ',
      subscriptionPlan: 'sandbox',
      subscriptionStatus: 'sandbox',
      parentFacilityId: rootId,
      isActive: true,
    },
  });

  await seedSandboxContent(sandbox.id);
  const counts = await sandboxCounts(sandbox.id);

  await logAudit({ userId: session.user.id, action: 'CREATE', entityType: 'Facility', entityId: sandbox.id, req });

  return NextResponse.json({ ...sandbox, counts }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!isAdmin(session.user.role)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Missing sandbox id.' }, { status: 400 });

  const target = await prisma.facility.findUnique({
    where: { id },
    select: { id: true, subscriptionPlan: true, parentFacilityId: true },
  });
  if (!target || !isSandboxFacility(target)) {
    return NextResponse.json({ error: 'That facility is not a sandbox. Nothing was deleted.' }, { status: 400 });
  }

  const rootId = await accountRootIdFor(session.user.facilityId);
  if (target.parentFacilityId !== rootId && session.user.role !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'That sandbox belongs to a different account.' }, { status: 403 });
  }

  await deleteSandboxFacility(id);
  await logAudit({ userId: session.user.id, action: 'DELETE', entityType: 'Facility', entityId: id, req });
  return NextResponse.json({ ok: true });
}
