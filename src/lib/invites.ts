import { randomBytes } from 'crypto';
import { prisma } from '@/lib/prisma';
import type { UserRole } from '@prisma/client';

// ─────────────────────────────────────────────────────────────────────────────
// Team invites, stored in the existing VerificationToken table (no schema
// change). Identifier format:
//   invite:{facilityId}:{ROLE}:{email-lowercase}
// The token is a random secret; only its holder can accept. Accepting an
// invite creates the user in that facility with that role - it can never
// create a facility or change an existing user's role.
// ─────────────────────────────────────────────────────────────────────────────

const INVITE_PREFIX = 'invite:';
export const INVITE_TTL_DAYS = 7;

export interface PendingInvite {
  email: string;
  role: UserRole;
  facilityId: string;
  token: string;
  expires: string;
  createdFromIdentifier: string;
}

function identifierFor(facilityId: string, role: string, email: string) {
  return `${INVITE_PREFIX}${facilityId}:${role}:${email.trim().toLowerCase()}`;
}

function parseIdentifier(identifier: string): Omit<PendingInvite, 'token' | 'expires'> | null {
  if (!identifier.startsWith(INVITE_PREFIX)) return null;
  const rest = identifier.slice(INVITE_PREFIX.length);
  const firstColon = rest.indexOf(':');
  const secondColon = rest.indexOf(':', firstColon + 1);
  if (firstColon < 0 || secondColon < 0) return null;
  const facilityId = rest.slice(0, firstColon);
  const role = rest.slice(firstColon + 1, secondColon) as UserRole;
  const email = rest.slice(secondColon + 1);
  if (!facilityId || !role || !email) return null;
  return { email, role, facilityId, createdFromIdentifier: identifier };
}

export async function createInvite(facilityId: string, email: string, role: UserRole) {
  const normalizedEmail = email.trim().toLowerCase();
  const identifier = identifierFor(facilityId, role, normalizedEmail);
  const token = randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000);

  // One live invite per email per facility: replace any older one.
  await prisma.verificationToken.deleteMany({ where: { identifier } });
  await prisma.verificationToken.create({ data: { identifier, token, expires } });

  return { email: normalizedEmail, role, token, expires };
}

export async function listPendingInvites(facilityId: string): Promise<PendingInvite[]> {
  const rows = await prisma.verificationToken.findMany({
    where: { identifier: { startsWith: `${INVITE_PREFIX}${facilityId}:` } },
    orderBy: { expires: 'asc' },
  });
  const now = Date.now();
  return rows
    .map((row) => {
      const parsed = parseIdentifier(row.identifier);
      if (!parsed) return null;
      return {
        ...parsed,
        token: row.token,
        expires: row.expires.toISOString(),
      } as PendingInvite;
    })
    .filter((x): x is PendingInvite => x !== null && new Date(x.expires).getTime() > now);
}

export async function countPendingInvites(facilityId: string): Promise<number> {
  const invites = await listPendingInvites(facilityId);
  return invites.length;
}

export async function revokeInvite(facilityId: string, email: string, role: string) {
  const identifier = identifierFor(facilityId, role, email);
  const result = await prisma.verificationToken.deleteMany({ where: { identifier } });
  return result.count > 0;
}

export async function findInviteByToken(token: string) {
  if (!token || token.length < 16) return null;
  const row = await prisma.verificationToken.findUnique({ where: { token } });
  if (!row) return null;
  const parsed = parseIdentifier(row.identifier);
  if (!parsed) return null;
  if (row.expires.getTime() <= Date.now()) {
    await prisma.verificationToken.deleteMany({ where: { identifier: row.identifier } });
    return null;
  }
  return { ...parsed, token: row.token, expires: row.expires };
}

export async function consumeInvite(token: string) {
  const invite = await findInviteByToken(token);
  if (!invite) return null;
  await prisma.verificationToken.deleteMany({ where: { identifier: invite.createdFromIdentifier } });
  return invite;
}

export function inviteLink(baseUrl: string, token: string) {
  return `${baseUrl.replace(/\/$/, '')}/invite/${token}`;
}
