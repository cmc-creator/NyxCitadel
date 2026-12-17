'use client';

import { useEffect, useState } from 'react';
import { Fingerprint, Loader2 } from 'lucide-react';
import { BIOMETRIC_SERVER, biometricPlugin, isNativeShell } from '@/lib/native';

// Face ID / Touch ID sign-in for the NyxCitadel app, built on the
// NativeBiometric plugin. The person's email and password are kept in
// the iOS Keychain (the plugin's credential store) after they turn this
// on, and a face or fingerprint check releases them for a normal
// credentials sign-in. Nothing here renders or runs in a browser.

export function biometricLabel(biometryType?: number): string {
  // Plugin BiometryType enum: 1 is Touch ID, 2 is Face ID.
  return biometryType === 1 ? 'Touch ID' : 'Face ID';
}

export async function biometricIsAvailable(): Promise<{ available: boolean; label: string }> {
  const plugin = biometricPlugin();
  if (!plugin) return { available: false, label: 'Face ID' };
  try {
    const result = await plugin.isAvailable();
    return { available: !!result.isAvailable, label: biometricLabel(result.biometryType) };
  } catch {
    return { available: false, label: 'Face ID' };
  }
}

export async function biometricHasSavedSignIn(): Promise<boolean> {
  const plugin = biometricPlugin();
  if (!plugin) return false;
  try {
    const creds = await plugin.getCredentials({ server: BIOMETRIC_SERVER });
    return Boolean(creds?.username && creds?.password);
  } catch {
    return false;
  }
}

// Saves sign-in details in the Keychain after a biometric check, so the
// person proves it is really them before anything is stored.
export async function biometricSaveSignIn(email: string, password: string): Promise<boolean> {
  const plugin = biometricPlugin();
  if (!plugin) return false;
  const { available, label } = await biometricIsAvailable();
  if (!available) return false;
  try {
    await plugin.verifyIdentity({
      reason: 'Turn on quick sign-in for NyxCitadel',
      title: `Turn on ${label}`,
      subtitle: 'NyxCitadel',
      description: `Use ${label} to sign in next time instead of typing your password.`,
    });
    await plugin.setCredentials({ username: email, password, server: BIOMETRIC_SERVER });
    return true;
  } catch {
    return false;
  }
}

export default function BiometricSignIn({
  onCredentials,
  onError,
}: {
  onCredentials: (email: string, password: string) => void;
  onError: (message: string) => void;
}) {
  const [visible, setVisible] = useState(false);
  const [label, setLabel] = useState('Face ID');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isNativeShell()) return;
    let cancelled = false;
    (async () => {
      const { available, label: kind } = await biometricIsAvailable();
      if (cancelled || !available) return;
      const saved = await biometricHasSavedSignIn();
      if (cancelled || !saved) return;
      setLabel(kind);
      setVisible(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!visible) return null;

  async function handleClick() {
    const plugin = biometricPlugin();
    if (!plugin || busy) return;
    setBusy(true);
    try {
      await plugin.verifyIdentity({
        reason: 'Sign in to NyxCitadel',
        title: 'NyxCitadel',
        subtitle: 'Sign in',
        description: `Use ${label} to sign in to NyxCitadel.`,
      });
      const creds = await plugin.getCredentials({ server: BIOMETRIC_SERVER });
      if (creds?.username && creds?.password) {
        onCredentials(creds.username, creds.password);
      } else {
        onError('No saved sign-in was found. Sign in with your password first.');
      }
    } catch {
      onError(`${label} did not go through. Sign in with your password instead.`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={busy}
      className="w-full flex items-center justify-center gap-2 py-3 px-4 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-xl transition-all bg-slate-800/80 border border-white/15 hover:bg-slate-800"
    >
      {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Fingerprint className="w-4 h-4" />}
      Sign in with {label}
    </button>
  );
}
