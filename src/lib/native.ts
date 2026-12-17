// ---------------------------------------------------------------------------
// Native shell bridge
// ---------------------------------------------------------------------------
// The store apps are Capacitor shells that load this site live. Capacitor
// injects a bridge (window.Capacitor) into the shell's web view, and the
// plugins installed in the shell (push notifications, camera, biometrics)
// are reachable through window.Capacitor.Plugins. This module is the one
// typed doorway to that bridge, following the same pattern the other Nyx
// apps use (Feed the Bear calls window.Capacitor.Plugins from its live
// site the same way).
//
// Everything here is inert in a normal browser: isNativeShell() is false,
// the plugin getters return null, and callers simply do not render or run
// the native features. Web behavior is unchanged.

export interface PushNotificationsPlugin {
  checkPermissions(): Promise<{ receive: string }>;
  requestPermissions(): Promise<{ receive: string }>;
  register(): Promise<void>;
  addListener(
    eventName: 'registration',
    listenerFunc: (token: { value: string }) => void
  ): Promise<{ remove: () => Promise<void> }>;
  addListener(
    eventName: 'registrationError',
    listenerFunc: (error: { error: string }) => void
  ): Promise<{ remove: () => Promise<void> }>;
  addListener(
    eventName: 'pushNotificationReceived',
    listenerFunc: (notification: { title?: string; body?: string; data?: Record<string, unknown> }) => void
  ): Promise<{ remove: () => Promise<void> }>;
  addListener(
    eventName: 'pushNotificationActionPerformed',
    listenerFunc: (action: { notification: { data?: Record<string, unknown> } }) => void
  ): Promise<{ remove: () => Promise<void> }>;
}

export interface CameraPlugin {
  getPhoto(options: {
    quality?: number;
    allowEditing?: boolean;
    resultType: 'uri' | 'base64' | 'dataUrl';
    source?: 'prompt' | 'camera' | 'photos';
    saveToGallery?: boolean;
  }): Promise<{ webPath?: string; base64String?: string; dataUrl?: string; format: string }>;
}

export interface NativeBiometricPlugin {
  // biometryType is the plugin's BiometryType enum number:
  // 0 none, 1 Touch ID, 2 Face ID, 3 fingerprint, 6 multiple.
  isAvailable(): Promise<{ isAvailable: boolean; biometryType?: number; deviceIsSecure?: boolean }>;
  verifyIdentity(options: {
    reason: string;
    title: string;
    subtitle?: string;
    description?: string;
    useFallback?: boolean;
    maxAttempts?: number;
  }): Promise<void>;
  setCredentials(options: { username: string; password: string; server: string }): Promise<void>;
  getCredentials(options: { server: string }): Promise<{ username: string; password: string }>;
  deleteCredentials(options: { server: string }): Promise<void>;
}

interface CapacitorBridge {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: {
    PushNotifications?: PushNotificationsPlugin;
    Camera?: CameraPlugin;
    NativeBiometric?: NativeBiometricPlugin;
  };
}

declare global {
  interface Window {
    Capacitor?: CapacitorBridge;
  }
}

export function getCapacitor(): CapacitorBridge | null {
  if (typeof window === 'undefined') return null;
  return window.Capacitor ?? null;
}

export function isNativeShell(): boolean {
  const cap = getCapacitor();
  try {
    return !!cap?.isNativePlatform?.();
  } catch {
    return false;
  }
}

export function nativePlatform(): string {
  const cap = getCapacitor();
  try {
    return cap?.getPlatform?.() ?? 'web';
  } catch {
    return 'web';
  }
}

export function pushNotificationsPlugin(): PushNotificationsPlugin | null {
  if (!isNativeShell()) return null;
  return getCapacitor()?.Plugins?.PushNotifications ?? null;
}

export function cameraPlugin(): CameraPlugin | null {
  if (!isNativeShell()) return null;
  return getCapacitor()?.Plugins?.Camera ?? null;
}

export function biometricPlugin(): NativeBiometricPlugin | null {
  if (!isNativeShell()) return null;
  return getCapacitor()?.Plugins?.NativeBiometric ?? null;
}

// Keychain server key the biometric sign-in details are stored under.
export const BIOMETRIC_SERVER = 'nyxcitadel.com';
