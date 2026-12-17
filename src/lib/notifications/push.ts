import http2 from 'node:http2';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';

// ---------------------------------------------------------------------------
// Push notifications (Apple Push Notification service)
// ---------------------------------------------------------------------------
// Sends the same compliance alerts that land in the in-app notification
// center to the user's iPhone app, when they have the app installed and
// allowed notifications. Device tokens are registered by the app through
// POST /api/devices (see src/app/api/devices/route.ts).
//
// Fails closed, like billing: without the APNs environment variables the
// send is skipped quietly and in-app notifications and email keep
// working exactly as before. Required environment (Vercel, NyxCitadel
// project):
//   APNS_KEY_ID    the key ID of the APNs key from the Apple Developer portal
//   APNS_AUTH_KEY  the full contents of that .p8 key file
//   APNS_TEAM_ID   the Apple Developer team ID
// Optional:
//   APNS_HOST      api.push.apple.com (default) or
//                  api.sandbox.push.apple.com for development builds

const APNS_TOPIC = 'com.nyxcollective.nyxcitadel';

type PushPayload = {
  title: string;
  body: string;
  linkUrl?: string | null;
};

let cachedToken: { jwt: string; expiresAt: number } | null = null;

function apnsConfigured(): boolean {
  return Boolean(process.env.APNS_KEY_ID && process.env.APNS_AUTH_KEY && process.env.APNS_TEAM_ID);
}

function base64Url(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

// APNs provider tokens are ES256 JWTs signed with the .p8 key. Apple
// accepts a token for up to an hour; refresh a little early.
function providerToken(): string | null {
  const keyId = process.env.APNS_KEY_ID;
  const teamId = process.env.APNS_TEAM_ID;
  const rawKey = process.env.APNS_AUTH_KEY;
  if (!keyId || !teamId || !rawKey) return null;

  const now = Math.floor(Date.now() / 1000);
  if (cachedToken && cachedToken.expiresAt > now + 60) return cachedToken.jwt;

  // The key may arrive with escaped newlines when pasted into a dashboard.
  const pem = rawKey.replace(/\\n/g, '\n');
  const header = base64Url(JSON.stringify({ alg: 'ES256', kid: keyId }));
  const claims = base64Url(JSON.stringify({ iss: teamId, iat: now }));
  const signingInput = `${header}.${claims}`;
  let signature: Buffer;
  try {
    signature = crypto.sign('sha256', Buffer.from(signingInput), {
      key: pem,
      dsaEncoding: 'ieee-p1363',
    });
  } catch {
    return null;
  }
  const jwt = `${signingInput}.${base64Url(signature)}`;
  cachedToken = { jwt, expiresAt: now + 50 * 60 };
  return jwt;
}

function sendOne(jwt: string, deviceToken: string, payload: PushPayload): Promise<{ status: number; reason?: string }> {
  const host = process.env.APNS_HOST || 'api.push.apple.com';
  return new Promise((resolve) => {
    let client: http2.ClientHttp2Session;
    try {
      client = http2.connect(`https://${host}`);
    } catch {
      resolve({ status: 0 });
      return;
    }
    client.on('error', () => resolve({ status: 0 }));

    const body = JSON.stringify({
      aps: {
        alert: { title: payload.title, body: payload.body },
        sound: 'default',
      },
      linkUrl: payload.linkUrl ?? null,
    });

    const req = client.request({
      ':method': 'POST',
      ':path': `/3/device/${deviceToken}`,
      authorization: `bearer ${jwt}`,
      'apns-topic': APNS_TOPIC,
      'apns-push-type': 'alert',
      'apns-priority': '10',
      'content-type': 'application/json',
      'content-length': Buffer.byteLength(body),
    });

    let status = 0;
    let data = '';
    req.on('response', (headers) => {
      status = Number(headers[':status'] ?? 0);
    });
    req.setEncoding('utf8');
    req.on('data', (chunk) => {
      data += chunk;
    });
    req.on('end', () => {
      client.close();
      let reason: string | undefined;
      try {
        reason = (JSON.parse(data) as { reason?: string }).reason;
      } catch {
        // Empty body on success.
      }
      resolve({ status, reason });
    });
    req.on('error', () => {
      client.close();
      resolve({ status: 0 });
    });
    req.end(body);
  });
}

/**
 * Sends a push to every iOS device the user has registered. Never throws:
 * push is a companion to the in-app notification, not a dependency of it.
 * Returns how many devices accepted the push.
 */
export async function sendPushToUser(userId: string, payload: PushPayload): Promise<number> {
  try {
    if (!apnsConfigured()) return 0;
    const jwt = providerToken();
    if (!jwt) return 0;

    const devices = await prisma.deviceToken.findMany({
      where: { userId, platform: 'ios' },
      select: { id: true, token: true },
    });
    if (devices.length === 0) return 0;

    let delivered = 0;
    for (const device of devices) {
      const result = await sendOne(jwt, device.token, payload);
      if (result.status === 200) {
        delivered += 1;
        await prisma.deviceToken
          .update({ where: { id: device.id }, data: { lastSeenAt: new Date() } })
          .catch(() => {});
      } else if (
        result.status === 410 ||
        result.reason === 'BadDeviceToken' ||
        result.reason === 'Unregistered' ||
        result.reason === 'DeviceTokenNotForTopic'
      ) {
        // Apple says this token is gone for good; stop sending to it.
        await prisma.deviceToken.delete({ where: { id: device.id } }).catch(() => {});
      }
    }
    return delivered;
  } catch {
    return 0;
  }
}
