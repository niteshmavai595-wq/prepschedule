import {
  doc,
  getDoc,
  increment,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { db, isOfflineFirestoreError, storage } from '../firebase';
import {
  AppDownloadStats,
  LandingScreenshotItem,
  sanitizePlainText,
  sanitizeSafeHttpUrl,
} from '../types/timetable';
import { getLocalVaultBlob, saveLocalVaultBlob } from './vaultStorage';

export const DEFAULT_LANDING_SCREENSHOTS: LandingScreenshotItem[] = [
  {
    id: 'timer-focus',
    title: 'Smart Background Countdown Timer & Focus Lock',
    caption:
      'Timestamp-backed countdown keeps running across app switches with Study Check-In verification and fullscreen Focus Lock.',
    imageUrl: '',
  },
  {
    id: 'scenic-themes',
    title: '6 Scenic 3D Glassmorphism Themes',
    caption:
      'Study inside Himalayan Sunrise, Misty Pine Forest, Cyber City, Deep Space, Cozy Rainy Window, or Stadium Floodlights.',
    imageUrl: '',
  },
  {
    id: 'study-vault',
    title: '5-Folder Study Vault with Topic Search & 4-Digit PIN',
    caption:
      'Organize teacher-wise PDFs, handwritten notes, and video links with live storage meter and instant search.',
    imageUrl: '',
  },
  {
    id: 'class-mode',
    title: 'Class Mode & One-Click Coaching App Hub',
    caption:
      'Auto-pauses self-study timers when opening notes or lectures and logs real Class Watch Time.',
    imageUrl: '',
  },
];

const STATS_CACHE_KEY = 'cadence-app-stats-cache-v1';
const LOCAL_RELEASE_OVERRIDE_KEY = 'cadence-apk-release-local-v1';
const ADMIN_PIN_STORAGE_KEY = 'cadence-apk-admin-pin-v1';
const ADMIN_PUBLISHER_EMAIL = 'niteshmavai595@gmail.com';
const MAX_SCREENSHOT_BYTES = 5 * 1024 * 1024;

export function isAdminPublisherEmail(email?: string | null): boolean {
  return (email || '').trim().toLowerCase() === ADMIN_PUBLISHER_EMAIL;
}

export function normalizeDirectApkUrl(rawUrl: string): string {
  const safe = sanitizeSafeHttpUrl(rawUrl);
  if (!safe) return '';
  // Convert standard Google Drive file viewer links into direct download URLs
  const driveMatch = safe.match(
    /^https:\/\/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/,
  );
  if (driveMatch?.[1]) {
    return `https://drive.google.com/uc?export=download&id=${driveMatch[1]}`;
  }
  return safe;
}

function normalizeScreenshots(raw: unknown): LandingScreenshotItem[] {
  const arr = Array.isArray(raw) ? raw : [];
  return DEFAULT_LANDING_SCREENSHOTS.map((fallback, idx) => {
    const match =
      arr.find(
        (item) =>
          item &&
          typeof item === 'object' &&
          (item as { id?: unknown }).id === fallback.id,
      ) ?? arr[idx];

    if (!match || typeof match !== 'object') {
      return fallback;
    }
    const obj = match as Record<string, unknown>;
    const title =
      (typeof obj.title === 'string' ? sanitizePlainText(obj.title, 100) : '') ||
      fallback.title;
    const caption =
      (typeof obj.caption === 'string' ? sanitizePlainText(obj.caption, 200) : '') ||
      fallback.caption;
    const imageUrl =
      typeof obj.imageUrl === 'string' && obj.imageUrl.trim()
        ? sanitizeSafeHttpUrl(obj.imageUrl)
        : '';

    return {
      id: fallback.id,
      title,
      caption,
      imageUrl,
    };
  });
}

export function loadCachedAppStats(): AppDownloadStats {
  const defaults: AppDownloadStats = {
    totalDownloads: 0,
    apkUrl: '',
    version: 'v1.0',
    screenshots: DEFAULT_LANDING_SCREENSHOTS,
  };
  try {
    const raw = localStorage.getItem(STATS_CACHE_KEY);
    const localOverrideRaw = localStorage.getItem(LOCAL_RELEASE_OVERRIDE_KEY);
    const base = raw ? (JSON.parse(raw) as Partial<AppDownloadStats>) : {};
    const override = localOverrideRaw
      ? (JSON.parse(localOverrideRaw) as Partial<AppDownloadStats>)
      : {};

    return {
      totalDownloads:
        typeof base.totalDownloads === 'number' && Number.isFinite(base.totalDownloads)
          ? Math.max(0, Math.round(base.totalDownloads))
          : defaults.totalDownloads,
      apkUrl:
        typeof override.apkUrl === 'string' && override.apkUrl
          ? sanitizeSafeHttpUrl(override.apkUrl)
          : typeof base.apkUrl === 'string'
            ? sanitizeSafeHttpUrl(base.apkUrl)
            : '',
      version:
        sanitizePlainText(
          typeof override.version === 'string'
            ? override.version
            : typeof base.version === 'string'
              ? base.version
              : '',
          32,
        ) || defaults.version,
      screenshots: normalizeScreenshots(override.screenshots ?? base.screenshots),
    };
  } catch {
    return defaults;
  }
}

function saveCachedAppStats(stats: AppDownloadStats): void {
  try {
    localStorage.setItem(STATS_CACHE_KEY, JSON.stringify(stats));
  } catch {
    // ignore storage quota failures
  }
}

export function subscribeAppDownloadStats(
  onData: (stats: AppDownloadStats) => void,
): () => void {
  onData(loadCachedAppStats());
  const statsRef = doc(db, 'appStats', 'downloads');
  const releaseRef = doc(db, 'appConfig', 'release');

  let statsSnapData: Record<string, unknown> | null = null;
  let releaseSnapData: Record<string, unknown> | null = null;

  const emitMerged = () => {
    const localOverrideRaw = (() => {
      try {
        const r = localStorage.getItem(LOCAL_RELEASE_OVERRIDE_KEY);
        return r ? (JSON.parse(r) as Partial<AppDownloadStats>) : null;
      } catch {
        return null;
      }
    })();

    const cached = loadCachedAppStats();
    const sData = statsSnapData ?? {};
    const rData = releaseSnapData ?? {};

    const releaseApkUrl =
      typeof rData.apkUrl === 'string' ? sanitizeSafeHttpUrl(rData.apkUrl) : '';
    const statsApkUrl =
      typeof sData.apkUrl === 'string' ? sanitizeSafeHttpUrl(sData.apkUrl) : '';
    const remoteApkUrl = releaseApkUrl || statsApkUrl;

    const releaseVersion =
      typeof rData.version === 'string' ? sanitizePlainText(rData.version, 32) : '';
    const statsVersion =
      typeof sData.version === 'string' ? sanitizePlainText(sData.version, 32) : '';
    const remoteVersion = releaseVersion || statsVersion || 'v1.0';

    const remoteScreenshots = normalizeScreenshots(sData.screenshots);
    const totalDownloads =
      typeof sData.totalDownloads === 'number' && Number.isFinite(sData.totalDownloads)
        ? Math.max(0, Math.round(sData.totalDownloads))
        : cached.totalDownloads;

    const merged: AppDownloadStats = {
      totalDownloads,
      apkUrl:
        remoteApkUrl ||
        (typeof localOverrideRaw?.apkUrl === 'string'
          ? sanitizeSafeHttpUrl(localOverrideRaw.apkUrl)
          : ''),
      version: remoteApkUrl
        ? remoteVersion
        : (typeof localOverrideRaw?.version === 'string'
            ? sanitizePlainText(localOverrideRaw.version, 32)
            : '') || remoteVersion,
      screenshots: remoteScreenshots.some((s) => Boolean(s.imageUrl))
        ? remoteScreenshots
        : normalizeScreenshots(localOverrideRaw?.screenshots ?? remoteScreenshots),
    };

    saveCachedAppStats(merged);
    onData(merged);
  };

  const unsubStats = onSnapshot(
    statsRef,
    (snap) => {
      statsSnapData = snap.exists() ? (snap.data() as Record<string, unknown>) : null;
      emitMerged();
    },
    (error) => {
      if (import.meta.env.DEV && !isOfflineFirestoreError(error)) {
        console.warn('Unable to subscribe to live appStats/downloads:', error);
      }
      onData(loadCachedAppStats());
    },
  );

  const unsubRelease = onSnapshot(
    releaseRef,
    (snap) => {
      releaseSnapData = snap.exists() ? (snap.data() as Record<string, unknown>) : null;
      emitMerged();
    },
    () => {
      // Optional appConfig/release doc may not exist yet
    },
  );

  return () => {
    unsubStats();
    unsubRelease();
  };
}

export async function incrementAppDownloadCount(): Promise<void> {
  const cached = loadCachedAppStats();
  saveCachedAppStats({
    ...cached,
    totalDownloads: cached.totalDownloads + 1,
  });

  const statsRef = doc(db, 'appStats', 'downloads');
  try {
    const snap = await getDoc(statsRef);
    if (!snap.exists()) {
      await setDoc(statsRef, {
        totalDownloads: 1,
        apkUrl: '',
        version: 'v1.0',
        screenshots: [],
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(statsRef, {
        totalDownloads: increment(1),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    if (import.meta.env.DEV && !isOfflineFirestoreError(error)) {
      console.warn('Download counter increment deferred:', error);
    }
  }
}

export async function saveApkReleaseConfig(params: {
  apkUrl: string;
  version: string;
  screenshots: LandingScreenshotItem[];
  userEmail?: string | null;
  emailVerified?: boolean;
}): Promise<{ syncedToCloud: boolean; message: string }> {
  const cleanApkUrl = normalizeDirectApkUrl(params.apkUrl);
  const cleanVersion = sanitizePlainText(params.version, 32) || 'v1.0';
  const cleanScreenshots = normalizeScreenshots(params.screenshots);

  try {
    localStorage.setItem(
      LOCAL_RELEASE_OVERRIDE_KEY,
      JSON.stringify({
        apkUrl: cleanApkUrl,
        version: cleanVersion,
        screenshots: cleanScreenshots,
      }),
    );
  } catch {
    // ignore storage errors
  }

  const cached = loadCachedAppStats();
  saveCachedAppStats({
    ...cached,
    apkUrl: cleanApkUrl,
    version: cleanVersion,
    screenshots: cleanScreenshots,
  });

  if (!isAdminPublisherEmail(params.userEmail) || !params.emailVerified) {
    return {
      syncedToCloud: false,
      message:
        'Saved on this device. Sign in with your verified Google admin account to publish globally to Firestore.',
    };
  }

  const statsRef = doc(db, 'appStats', 'downloads');
  const releaseRef = doc(db, 'appConfig', 'release');
  try {
    const snap = await getDoc(statsRef);
    if (!snap.exists()) {
      await setDoc(statsRef, {
        totalDownloads: Math.max(0, cached.totalDownloads),
        apkUrl: cleanApkUrl,
        version: cleanVersion,
        screenshots: cleanScreenshots,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(statsRef, {
        apkUrl: cleanApkUrl,
        version: cleanVersion,
        screenshots: cleanScreenshots,
        updatedAt: serverTimestamp(),
      });
    }
    await setDoc(releaseRef, {
      apkUrl: cleanApkUrl,
      version: cleanVersion,
      updatedAt: serverTimestamp(),
    });
    return {
      syncedToCloud: true,
      message: 'APK download link & screenshots published live to Firebase Firestore!',
    };
  } catch (error) {
    if (import.meta.env.DEV) {
      console.warn('Firestore publish failed, kept local config:', error);
    }
    return {
      syncedToCloud: false,
      message:
        'Saved locally. Verify your Google admin session & Firestore rules to publish globally.',
    };
  }
}

export async function uploadLandingScreenshotFile(params: {
  slotId: string;
  file: File;
  canUploadCloud: boolean;
}): Promise<{ imageUrl: string; localBlobKey: string; usedCloud: boolean }> {
  const { slotId, file, canUploadCloud } = params;
  const ext = file.name.toLowerCase();
  const isImage =
    file.type === 'image/png' ||
    file.type === 'image/jpeg' ||
    file.type === 'image/webp' ||
    ext.endsWith('.png') ||
    ext.endsWith('.jpg') ||
    ext.endsWith('.jpeg') ||
    ext.endsWith('.webp');

  if (!isImage) {
    throw new Error('Only PNG, JPG, JPEG, or WebP screenshots are allowed.');
  }
  if (file.size <= 0 || file.size > MAX_SCREENSHOT_BYTES) {
    throw new Error('Screenshot must be under 5 MB.');
  }

  const localBlobKey = `landing_shot_${slotId}`;
  await saveLocalVaultBlob(
    localBlobKey,
    file,
    file.type || 'image/png',
  );

  if (canUploadCloud) {
    const safeName =
      file.name.replace(/[^a-zA-Z0-9._\-]/g, '_').slice(0, 60) || 'screenshot.png';
    const path = `public/landing/screenshots/${slotId}_${Date.now()}_${safeName}`;
    try {
      const storageRef = ref(storage, path);
      const url = await new Promise<string>((resolve, reject) => {
        const task = uploadBytesResumable(storageRef, file, {
          contentType: file.type || 'image/png',
        });
        const timeoutId = window.setTimeout(() => {
          task.cancel();
          reject(new Error('Cloud Storage timeout'));
        }, 18_000);
        task.on(
          'state_changed',
          undefined,
          (err) => {
            window.clearTimeout(timeoutId);
            reject(err);
          },
          async () => {
            window.clearTimeout(timeoutId);
            try {
              const dl = await getDownloadURL(task.snapshot.ref);
              resolve(dl);
            } catch (err) {
              reject(err);
            }
          },
        );
      });
      return { imageUrl: url, localBlobKey, usedCloud: true };
    } catch {
      // Fall back cleanly to local IndexedDB preview
    }
  }

  return { imageUrl: '', localBlobKey, usedCloud: false };
}

export async function resolveLocalLandingScreenshotUrl(
  slotId: string,
): Promise<string> {
  const blob = await getLocalVaultBlob(`landing_shot_${slotId}`);
  return blob ? URL.createObjectURL(blob) : '';
}

// --- Salted SHA-256 Admin PIN Utilities (Zero hardcoded passcodes) ---
interface StoredAdminPin {
  saltHex: string;
  hashHex: string;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function computePinHash(saltHex: string, pin: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${saltHex}:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

export function hasConfiguredAdminPin(): boolean {
  try {
    const raw = localStorage.getItem(ADMIN_PIN_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Partial<StoredAdminPin>;
    return Boolean(parsed.saltHex && parsed.hashHex);
  } catch {
    return false;
  }
}

export async function setupAdminPin(pin: string): Promise<void> {
  const cleanPin = pin.trim();
  if (!/^\d{4,8}$/.test(cleanPin)) {
    throw new Error('Admin PIN must be 4 to 8 digits.');
  }
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const saltHex = bytesToHex(salt);
  const hashHex = await computePinHash(saltHex, cleanPin);
  localStorage.setItem(
    ADMIN_PIN_STORAGE_KEY,
    JSON.stringify({ saltHex, hashHex }),
  );
}

export async function verifyAdminPin(pin: string): Promise<boolean> {
  try {
    const raw = localStorage.getItem(ADMIN_PIN_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Partial<StoredAdminPin>;
    if (!parsed.saltHex || !parsed.hashHex) return false;
    const candidate = await computePinHash(parsed.saltHex, pin.trim());
    if (candidate.length !== parsed.hashHex.length) return false;
    let diff = 0;
    for (let i = 0; i < candidate.length; i += 1) {
      diff |= candidate.charCodeAt(i) ^ parsed.hashHex.charCodeAt(i);
    }
    return diff === 0;
  } catch {
    return false;
  }
}

export function clearAdminPinForReset(): void {
  try {
    localStorage.removeItem(ADMIN_PIN_STORAGE_KEY);
  } catch {
    // ignore
  }
}
