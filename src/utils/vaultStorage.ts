import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytesResumable,
} from 'firebase/storage';
import { storage } from '../firebase';
import {
  MAX_VAULT_FILE_BYTES,
  VaultFile,
  VaultStorageMode,
} from '../types/timetable';

export type VaultFileValidationResult =
  | { valid: true; fileType: 'pdf' | 'image' }
  | { valid: false; error: string; fileType?: undefined };

export function validateVaultUploadFile(file: File): VaultFileValidationResult {
  const ext = file.name.toLowerCase();
  const isPdf = file.type === 'application/pdf' || ext.endsWith('.pdf');
  const isImage =
    file.type === 'image/png' ||
    file.type === 'image/jpeg' ||
    ext.endsWith('.png') ||
    ext.endsWith('.jpg') ||
    ext.endsWith('.jpeg');

  if (!isPdf && !isImage) {
    return {
      valid: false,
      error: 'Only safe PDF (.pdf) and Class Image (.png, .jpg, .jpeg) files are allowed.',
    };
  }
  if (file.size <= 0) {
    return { valid: false, error: 'Selected file is empty.' };
  }
  if (file.size > MAX_VAULT_FILE_BYTES) {
    return { valid: false, error: 'File exceeds the 25 MB per-file safety limit.' };
  }
  return { valid: true, fileType: isPdf ? 'pdf' : 'image' };
}

const IDB_NAME = 'cadence_study_vault_db';
const IDB_STORE = 'vault_blobs';
const IDB_VERSION = 1;

function openVaultDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }
    const request = indexedDB.open(IDB_NAME, IDB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB.'));
  });
}

export async function saveLocalVaultBlob(
  fileId: string,
  blob: Blob,
  mimeType: string,
): Promise<void> {
  const db = await openVaultDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    store.put({ id: fileId, blob, mimeType, savedAt: Date.now() });
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to save file to local device storage.'));
    };
  });
}

export async function getLocalVaultBlob(fileId: string): Promise<Blob | null> {
  try {
    const db = await openVaultDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(fileId);
      req.onsuccess = () => {
        db.close();
        const record = req.result as { blob?: Blob } | undefined;
        resolve(record?.blob ?? null);
      };
      req.onerror = () => {
        db.close();
        reject(req.error ?? new Error('Failed to read local file.'));
      };
    });
  } catch {
    return null;
  }
}

export async function deleteLocalVaultBlob(fileId: string): Promise<void> {
  try {
    const db = await openVaultDatabase();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(fileId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // ignore cleanup failures
  }
}

export interface UploadedVaultBinaryResult {
  storageMode: VaultStorageMode;
  url: string;
  storagePath: string;
  usedFallback: boolean;
}

export async function uploadVaultMaterialBinary(params: {
  uid: string | null;
  folderId: string;
  fileId: string;
  file: File;
  onProgress?: (percent: number) => void;
}): Promise<UploadedVaultBinaryResult> {
  const { uid, folderId, fileId, file, onProgress } = params;
  const validation = validateVaultUploadFile(file);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  // Always cache locally in IndexedDB as an instant offline / fallback source
  await saveLocalVaultBlob(fileId, file, file.type || 'application/octet-stream');

  if (!uid) {
    onProgress?.(100);
    return {
      storageMode: 'indexeddb',
      url: '',
      storagePath: '',
      usedFallback: false,
    };
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._\-]/g, '_').slice(0, 80) || 'material';
  const storagePath = `users/${uid}/vault/${folderId}/${fileId}_${safeName}`;

  try {
    const storageRef = ref(storage, storagePath);
    const url = await new Promise<string>((resolve, reject) => {
      const uploadTask = uploadBytesResumable(storageRef, file, {
        contentType: file.type || 'application/octet-stream',
      });

      const timeoutId = window.setTimeout(() => {
        uploadTask.cancel();
        reject(new Error('Cloud Storage upload timed out. Using local device vault.'));
      }, 20_000);

      uploadTask.on(
        'state_changed',
        (snapshot) => {
          if (snapshot.totalBytes > 0) {
            const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
            onProgress?.(pct);
          }
        },
        (error) => {
          window.clearTimeout(timeoutId);
          reject(error);
        },
        async () => {
          window.clearTimeout(timeoutId);
          try {
            const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
            onProgress?.(100);
            resolve(downloadUrl);
          } catch (err) {
            reject(err);
          }
        },
      );
    });

    return {
      storageMode: 'firebase-storage',
      url,
      storagePath,
      usedFallback: false,
    };
  } catch {
    // Graceful IndexedDB fallback when Cloud Storage rules/CORS or network reject upload
    onProgress?.(100);
    return {
      storageMode: 'indexeddb',
      url: '',
      storagePath: '',
      usedFallback: true,
    };
  }
}

export async function removeVaultMaterialBinary(file: VaultFile): Promise<void> {
  await deleteLocalVaultBlob(file.id);
  if (file.storageMode === 'firebase-storage' && file.storagePath) {
    try {
      await deleteObject(ref(storage, file.storagePath));
    } catch {
      // Ignore if object was already deleted or unauthorized
    }
  }
}

export async function resolveVaultFileUrl(file: VaultFile): Promise<{
  srcUrl: string;
  isObjectUrl: boolean;
}> {
  // Check local IndexedDB cache first for fast offline-ready preview, then remote URL
  const localBlob = await getLocalVaultBlob(file.id);
  if (localBlob) {
    return {
      srcUrl: URL.createObjectURL(localBlob),
      isObjectUrl: true,
    };
  }
  if (file.url) {
    return {
      srcUrl: file.url,
      isObjectUrl: false,
    };
  }
  return { srcUrl: '', isObjectUrl: false };
}
