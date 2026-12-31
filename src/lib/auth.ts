import NextAuth, { type DefaultSession } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import Google from 'next-auth/providers/google';
import { prisma } from '@/lib/prisma';
import { compare } from 'bcryptjs';
import { z } from 'zod';
import type { UserRole } from '@prisma/client';
import { authConfig } from '@/auth.config';
import { verifySync } from 'otplib';

// Extend the session and JWT types to include role, facilityId, and department
declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      role: UserRole;
      facilityId: string;
      department: string | null;
    } & DefaultSession['user'];
  }

  interface User {
    role: UserRole;
    facilityId: string;
    department: string | null;
  }
}

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  totpToken: z.string().optional(),
});

// Google sign-in is registered only when its OAuth credentials are
// configured. Env names match .env.example (GOOGLE_CLIENT_ID and
// GOOGLE_CLIENT_SECRET), with the Auth.js defaults (AUTH_GOOGLE_ID and
// AUTH_GOOGLE_SECRET) as a fallback.
const googleClientId =
  process.env.GOOGLE_CLIENT_ID ?? process.env.AUTH_GOOGLE_ID;
const googleClientSecret =
  process.env.GOOGLE_CLIENT_SECRET ?? process.env.AUTH_GOOGLE_SECRET;

// Finds the existing NyxCitadel user for a Google email address. Google
// sign-in never creates a user or a facility: it only signs in someone
// who already has an account here, matched by email.
async function findExistingUserByEmail(email: string) {
  return prisma.user.findFirst({
    where: { email: { equals: email.toLowerCase(), mode: 'insensitive' } },
    select: {
      id: true, email: true, role: true, facilityId: true,
      department: true, isActive: true,
    },
  });
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  basePath: '/api/nyx-auth',
  ...authConfig,
  callbacks: {
    ...authConfig.callbacks,
    // Google gate: only a verified Google email that matches an existing,
    // active NyxCitadel user may sign in. Anyone else is denied, so a
    // Google sign-in can never create a duplicate user or facility.
    async signIn({ account, profile }) {
      if (account?.provider !== 'google') return true;
      const googleProfile = profile as
        | { email?: string; email_verified?: boolean }
        | undefined;
      const email = googleProfile?.email?.toLowerCase();
      if (!email || googleProfile?.email_verified !== true) return false;
      const existing = await findExistingUserByEmail(email);
      return !!existing?.isActive;
    },
    // On a Google sign-in, stamp the token from the existing database
    // user (id, role, facility) rather than the Google profile, so the
    // session lands in the person's real facility with their real role.
    async jwt(params) {
      const { token, account, profile, user } = params;
      if (account?.provider === 'google') {
        const email = (
          (profile as { email?: string } | undefined)?.email ??
          (user as { email?: string } | undefined)?.email ??
          (token.email as string | undefined)
        )?.toLowerCase();
        if (email) {
          const dbUser = await findExistingUserByEmail(email);
          if (dbUser) {
            token.id = dbUser.id;
            token.role = dbUser.role;
            token.facilityId = dbUser.facilityId;
            token.department = dbUser.department ?? null;
            await prisma.user.update({
              where: { id: dbUser.id },
              data: { lastLoginAt: new Date() },
            });
          }
        }
        return token;
      }
      const baseJwt = authConfig.callbacks?.jwt;
      return baseJwt ? baseJwt(params) : token;
    },
  },
  session: { strategy: 'jwt', maxAge: 8 * 60 * 60 }, // 8-hour sessions
  providers: [
    ...(googleClientId && googleClientSecret
      ? [
          Google({
            clientId: googleClientId,
            clientSecret: googleClientSecret,
          }),
        ]
      : []),
    Credentials({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
        totpToken: { label: 'Auth Code', type: 'text' },
      },
      async authorize(credentials: Partial<Record<"email" | "password" | "totpToken", unknown>>) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const user = await prisma.user.findUnique({
          where: { email: parsed.data.email },
          select: {
            id: true, email: true, name: true, image: true, passwordHash: true,
            role: true, facilityId: true, department: true, isActive: true,
            totpEnabled: true, totpSecret: true, backupCodes: true,
          },
        });

        if (!user || !user.passwordHash || !user.isActive) return null;

        const passwordValid = await compare(
          parsed.data.password,
          user.passwordHash
        );

        if (!passwordValid) return null;

        // 2FA check
        if (user.totpEnabled && user.totpSecret) {
          const token = typeof parsed.data.totpToken === 'string' ? parsed.data.totpToken.replace(/\s/g, '') : '';
          if (!token) return null; // 2FA required but no code provided
          const verifyResult = verifySync({ token, secret: user.totpSecret });
          const isValidTotp = verifyResult.valid;
          // Also allow backup code
          if (!isValidTotp) {
            const codes = user.backupCodes ?? [];
            const backupMatch = codes.findIndex(bc => bc === token);
            if (backupMatch === -1) return null;
            // Consume backup code (one-time use)
            const remaining = codes.filter((_, i) => i !== backupMatch);
            await prisma.user.update({ where: { id: user.id }, data: { backupCodes: remaining } });
          }
        }

        // Update last login
        await prisma.user.update({
          where: { id: user.id },
          data: { lastLoginAt: new Date() },
        });

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          role: user.role,
          facilityId: user.facilityId,
          department: user.department ?? null,
        };
      },
    }),
  ],
});
