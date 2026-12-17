import {
  DocumentReference,
  DocumentSnapshot,
  Firestore,
  getDoc,
  getDocFromCache,
  waitForPendingWrites,
} from 'firebase/firestore';
import {
  CustomCalendarEvent,
  DailyLog,
  DayTemplate,
  MockTestLog,
  StudySession,
  StudyTask,
  Subject,
  SyllabusTopic,
  VaultFile,
  VaultFolder,
  VaultPinRecord,
} from '../types/timetable';
import { isOfflineFirestoreError } from '../firebase';
import { loadEncryptedLocalJson, saveEncryptedLocalJson } from './cryptoSecurity';

export interface OfflineCloudCachePayload {
  schemaVersion: number;
  updatedAt: string;
  quickPins: string[];
  customEvents: CustomCalendarEvent[];
  vaultPin: VaultPinRecord | null;
  dayTemplates: Record<string, DayTemplate>;
  dailyLogs: Record<string, DailyLog>;
  mockTests: Record<string, MockTestLog>;
  subjects: Subject[];
  sessions: StudySession[];
  tasks: StudyTask[];
  vaultFolders: VaultFolder[];
  vaultFiles: VaultFile[];
  syllabusProgress?: SyllabusTopic[];
}

export interface OfflineSyncQueueMeta {
  pendingCount: number;
  pendingFirestoreSync: boolean;
  pendingDriveSync: boolean;
  lastQueuedAt: string | null;
  lastSyncedAt: string | null;
}

export const EMPTY_SYNC_QUEUE_META: OfflineSyncQueueMeta = {
  pendingCount: 0,
  pendingFirestoreSync: false,
  pendingDriveSync: false,
  lastQueuedAt: null,
  lastSyncedAt: null,
};

function getCloudCacheKey(uid: string): string {
  return `cadence-cloud-offline-cache-v1-${uid}`;
}

function getSyncQueueKey(uid: string): string {
  return `cadence-offline-sync-queue-v1-${uid}`;
}

export function isAppOnline(): boolean {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine;
}

export async function loadEncryptedCloudCache(
  uid: string,
): Promise<OfflineCloudCachePayload | null> {
  if (!uid) return null;
  return await loadEncryptedLocalJson<OfflineCloudCachePayload>(getCloudCacheKey(uid));
}

export async function saveEncryptedCloudCache(
  uid: string,
  payload: OfflineCloudCachePayload,
): Promise<void> {
  if (!uid) return;
  await saveEncryptedLocalJson(getCloudCacheKey(uid), payload);
}

export async function loadOfflineSyncQueueMeta(
  uid: string,
): Promise<OfflineSyncQueueMeta> {
  if (!uid) return { ...EMPTY_SYNC_QUEUE_META };
  const loaded = await loadEncryptedLocalJson<Partial<OfflineSyncQueueMeta>>(
    getSyncQueueKey(uid),
  );
  if (!loaded || typeof loaded !== 'object') {
    return { ...EMPTY_SYNC_QUEUE_META };
  }
  return {
    pendingCount:
      typeof loaded.pendingCount === 'number' && loaded.pendingCount >= 0
        ? Math.round(loaded.pendingCount)
        : 0,
    pendingFirestoreSync: Boolean(loaded.pendingFirestoreSync),
    pendingDriveSync: Boolean(loaded.pendingDriveSync),
    lastQueuedAt: typeof loaded.lastQueuedAt === 'string' ? loaded.lastQueuedAt : null,
    lastSyncedAt: typeof loaded.lastSyncedAt === 'string' ? loaded.lastSyncedAt : null,
  };
}

export async function saveOfflineSyncQueueMeta(
  uid: string,
  meta: OfflineSyncQueueMeta,
): Promise<void> {
  if (!uid) return;
  await saveEncryptedLocalJson(getSyncQueueKey(uid), meta);
}

/**
 * Reads a Firestore document safely when offline (using local IndexedDB cache)
 * without blocking or throwing offline errors.
 */
export async function getDocCacheFirst<T>(
  ref: DocumentReference<T>,
): Promise<DocumentSnapshot<T> | null> {
  if (!isAppOnline()) {
    try {
      return await getDocFromCache(ref);
    } catch {
      return null;
    }
  }
  try {
    return await getDoc(ref);
  } catch (err) {
    if (isOfflineFirestoreError(err)) {
      try {
        return await getDocFromCache(ref);
      } catch {
        return null;
      }
    }
    throw err;
  }
}

/**
 * Executes a Firestore write while ensuring UI modals/buttons resolve immediately
 * when offline (since persistentLocalCache queues the mutation into IndexedDB synchronously),
 * and gracefully marks the offline sync queue if the connection drops mid-write.
 */
export async function commitFirestoreOfflineSafe(
  writePromise: Promise<unknown>,
  options?: {
    onQueuedOffline?: () => void;
    timeoutMs?: number;
  },
): Promise<{ queuedOffline: boolean }> {
  let settled = false;
  const wrapped = writePromise.then(
    () => {
      settled = true;
      return { queuedOffline: false };
    },
    (err) => {
      settled = true;
      if (isOfflineFirestoreError(err)) {
        options?.onQueuedOffline?.();
        return { queuedOffline: true };
      }
      throw err;
    },
  );

  // When offline, persistentLocalCache already persisted the write locally to IndexedDB.
  // Yield briefly so IndexedDB enqueues cleanly, then return immediately without hanging the UI.
  if (!isAppOnline()) {
    options?.onQueuedOffline?.();
    await new Promise<void>((resolve) => setTimeout(resolve, 60));
    return { queuedOffline: true };
  }

  const timeoutMs = options?.timeoutMs ?? 2500;
  let timerId: number | undefined;
  const timeoutPromise = new Promise<{ queuedOffline: boolean }>((resolve) => {
    timerId = window.setTimeout(() => {
      if (!settled) {
        options?.onQueuedOffline?.();
        resolve({ queuedOffline: true });
      }
    }, timeoutMs);
  });

  try {
    return await Promise.race([wrapped, timeoutPromise]);
  } finally {
    if (timerId !== undefined) {
      window.clearTimeout(timerId);
    }
  }
}

/**
 * Waits briefly for Firestore IndexedDB queued writes to flush once connectivity returns.
 */
export async function flushFirestorePendingWritesSafe(
  db: Firestore,
  timeoutMs = 7000,
): Promise<boolean> {
  if (!isAppOnline()) return false;
  try {
    await Promise.race([
      waitForPendingWrites(db),
      new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
    ]);
    return isAppOnline();
  } catch {
    return false;
  }
}
