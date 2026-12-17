'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { isNativeShell, nativePlatform, pushNotificationsPlugin } from '@/lib/native';

// Registers this device for compliance alert push notifications when the
// site is running inside the NyxCitadel app. Renders nothing and does
// nothing at all in a normal browser.
//
// Permission approach: if notifications are already allowed, register
// quietly. If the person has never been asked, ask once (the native iOS
// prompt) and remember that we asked, the same one-time pattern the
// other Nyx apps use. Tapping a notification opens the page it is about.

const ASKED_KEY = 'nyxcitadel_push_asked';
let started = false;

export default function NativePushSetup() {
  const router = useRouter();

  useEffect(() => {
    if (started) return;
    if (!isNativeShell()) return;
    const plugin = pushNotificationsPlugin();
    if (!plugin) return;
    started = true;

    let cancelled = false;

    plugin
      .addListener('registration', async ({ value }) => {
        try {
          await fetch('/api/devices', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: value, platform: nativePlatform() }),
          });
        } catch {
          // Registration retries on the next app open.
        }
      })
      .catch(() => {});

    plugin
      .addListener('pushNotificationActionPerformed', (action) => {
        const linkUrl = action?.notification?.data?.linkUrl;
        if (typeof linkUrl === 'string' && linkUrl.startsWith('/')) {
          // Give the web view a beat to finish launching on a cold start.
          setTimeout(() => router.push(linkUrl), 350);
        }
      })
      .catch(() => {});

    (async () => {
      try {
        const permission = await plugin.checkPermissions();
        if (cancelled) return;
        if (permission.receive === 'granted') {
          await plugin.register();
        } else if (permission.receive === 'prompt' && localStorage.getItem(ASKED_KEY) !== '1') {
          localStorage.setItem(ASKED_KEY, '1');
          const asked = await plugin.requestPermissions();
          if (asked.receive === 'granted') await plugin.register();
        }
      } catch {
        // Push is optional; the in-app notification center still works.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  return null;
}
