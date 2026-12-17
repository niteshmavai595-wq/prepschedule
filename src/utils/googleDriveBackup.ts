import { VaultFile } from '../types/timetable';
import { getLocalVaultBlob, saveLocalVaultBlob } from './vaultStorage';

export const DRIVE_BACKUP_FOLDER_NAME = 'Cadence_Study_Timetable_Backup';
const DRIVE_VAULT_SUBFOLDER_NAME = 'Study_Vault_Files';
const DRIVE_BACKUP_JSON_NAME = 'cadence_study_backup.json';

export type DriveSyncStatus =
  | 'idle'
  | 'syncing'
  | 'synced'
  | 'needs-reconnect'
  | 'error';

export class DriveAuthExpiredError extends Error {
  constructor(message = 'Google Drive session expired. Click Sync Now to reconnect.') {
    super(message);
    this.name = 'DriveAuthExpiredError';
  }
}

interface DriveFileEntry {
  id: string;
  name: string;
  mimeType?: string;
  modifiedTime?: string;
}

async function driveFetch(
  url: string,
  accessToken: string,
  init?: RequestInit,
): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.headers ?? {}),
    },
  });
  if (res.status === 401 || res.status === 403) {
    throw new DriveAuthExpiredError();
  }
  return res;
}

function escapeDriveQueryValue(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

async function findFolderByName(
  accessToken: string,
  folderName: string,
  parentId?: string,
): Promise<string | null> {
  const parentClause = parentId
    ? ` and '${escapeDriveQueryValue(parentId)}' in parents`
    : ` and 'root' in parents`;
  const q = `name='${escapeDriveQueryValue(folderName)}' and mimeType='application/vnd.google-apps.folder' and trashed=false${parentClause}`;
  const params = new URLSearchParams({
    q,
    fields: 'files(id,name)',
    pageSize: '5',
    spaces: 'drive',
  });

  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken,
  );
  if (!res.ok) {
    throw new Error(`Drive folder lookup failed (${res.status}).`);
  }
  const json = (await res.json()) as { files?: DriveFileEntry[] };
  return json.files?.[0]?.id ?? null;
}

async function createFolder(
  accessToken: string,
  folderName: string,
  parentId?: string,
): Promise<string> {
  const metadata: Record<string, unknown> = {
    name: folderName,
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentId) {
    metadata.parents = [parentId];
  }

  const res = await driveFetch('https://www.googleapis.com/drive/v3/files?fields=id', accessToken, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(metadata),
  });
  if (!res.ok) {
    throw new Error(`Could not create Google Drive folder (${res.status}).`);
  }
  const created = (await res.json()) as { id: string };
  return created.id;
}

export async function ensureDriveBackupFolders(accessToken: string): Promise<{
  rootFolderId: string;
  vaultFolderId: string;
}> {
  let rootFolderId = await findFolderByName(accessToken, DRIVE_BACKUP_FOLDER_NAME);
  if (!rootFolderId) {
    rootFolderId = await createFolder(accessToken, DRIVE_BACKUP_FOLDER_NAME);
  }

  let vaultFolderId = await findFolderByName(
    accessToken,
    DRIVE_VAULT_SUBFOLDER_NAME,
    rootFolderId,
  );
  if (!vaultFolderId) {
    vaultFolderId = await createFolder(
      accessToken,
      DRIVE_VAULT_SUBFOLDER_NAME,
      rootFolderId,
    );
  }

  return { rootFolderId, vaultFolderId };
}

async function findFileInFolder(
  accessToken: string,
  folderId: string,
  fileName: string,
): Promise<DriveFileEntry | null> {
  const q = `name='${escapeDriveQueryValue(fileName)}' and '${escapeDriveQueryValue(folderId)}' in parents and trashed=false`;
  const params = new URLSearchParams({
    q,
    fields: 'files(id,name,mimeType,modifiedTime)',
    pageSize: '5',
  });
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken,
  );
  if (!res.ok) {
    throw new Error(`Drive file search failed (${res.status}).`);
  }
  const json = (await res.json()) as { files?: DriveFileEntry[] };
  return json.files?.[0] ?? null;
}

async function listFilesInFolder(
  accessToken: string,
  folderId: string,
): Promise<DriveFileEntry[]> {
  const q = `'${escapeDriveQueryValue(folderId)}' in parents and trashed=false`;
  const params = new URLSearchParams({
    q,
    fields: 'files(id,name,mimeType,modifiedTime)',
    pageSize: '200',
  });
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken,
  );
  if (!res.ok) {
    throw new Error(`Drive file list failed (${res.status}).`);
  }
  const json = (await res.json()) as { files?: DriveFileEntry[] };
  return json.files ?? [];
}

async function uploadMultipartBlob(params: {
  accessToken: string;
  existingFileId?: string;
  parentFolderId: string;
  fileName: string;
  mimeType: string;
  blob: Blob;
}): Promise<DriveFileEntry> {
  const { accessToken, existingFileId, parentFolderId, fileName, mimeType, blob } = params;
  const boundary = `cadence_drive_boundary_${Date.now()}`;

  const metadata: Record<string, unknown> = existingFileId
    ? { name: fileName, mimeType }
    : { name: fileName, mimeType, parents: [parentFolderId] };

  const metaPart = new Blob(
    [
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`,
      JSON.stringify(metadata),
      `\r\n--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`,
    ],
    { type: 'text/plain' },
  );
  const closePart = new Blob([`\r\n--${boundary}--`], { type: 'text/plain' });
  const body = new Blob([metaPart, blob, closePart], {
    type: `multipart/related; boundary=${boundary}`,
  });

  const url = existingFileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(existingFileId)}?uploadType=multipart&fields=id,name,modifiedTime`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime';

  const res = await driveFetch(url, accessToken, {
    method: existingFileId ? 'PATCH' : 'POST',
    headers: {
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  });

  if (!res.ok) {
    throw new Error(`Google Drive upload failed (${res.status}).`);
  }
  return (await res.json()) as DriveFileEntry;
}

export async function downloadDriveBackupJson(
  accessToken: string,
  rootFolderId: string,
): Promise<Record<string, unknown> | null> {
  const existing = await findFileInFolder(
    accessToken,
    rootFolderId,
    DRIVE_BACKUP_JSON_NAME,
  );
  if (!existing) return null;

  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(existing.id)}?alt=media`,
    accessToken,
  );
  if (!res.ok) {
    throw new Error(`Unable to read Drive backup (${res.status}).`);
  }
  const parsed: unknown = await res.json();
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return null;
  }
  return parsed as Record<string, unknown>;
}

export async function uploadDriveBackupJson(
  accessToken: string,
  rootFolderId: string,
  payload: Record<string, unknown>,
): Promise<{ fileId: string; modifiedTime: string }> {
  const existing = await findFileInFolder(
    accessToken,
    rootFolderId,
    DRIVE_BACKUP_JSON_NAME,
  );
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const saved = await uploadMultipartBlob({
    accessToken,
    existingFileId: existing?.id,
    parentFolderId: rootFolderId,
    fileName: DRIVE_BACKUP_JSON_NAME,
    mimeType: 'application/json',
    blob,
  });
  return {
    fileId: saved.id,
    modifiedTime: saved.modifiedTime || new Date().toISOString(),
  };
}

function getDriveVaultFileName(vf: VaultFile): string {
  const safeName = vf.name.replace(/[^a-zA-Z0-9._\- ]/g, '_').trim().slice(0, 60) || 'material';
  const ext =
    vf.fileType === 'pdf'
      ? '.pdf'
      : vf.mimeType === 'image/png'
        ? '.png'
        : '.jpg';
  const hasExt = /\.(pdf|png|jpe?g)$/i.test(safeName);
  return `${vf.id}__${safeName}${hasExt ? '' : ext}`;
}

export async function syncVaultBinariesWithDrive(
  accessToken: string,
  vaultFolderId: string,
  vaultFiles: VaultFile[],
): Promise<{ uploadedCount: number; restoredCount: number }> {
  const binaryFiles = vaultFiles.filter(
    (vf) => vf.fileType === 'pdf' || vf.fileType === 'image',
  );
  if (binaryFiles.length === 0) {
    return { uploadedCount: 0, restoredCount: 0 };
  }

  const remoteEntries = await listFilesInFolder(accessToken, vaultFolderId);
  const remoteByFileId = new Map<string, DriveFileEntry>();
  for (const entry of remoteEntries) {
    const prefix = entry.name.split('__')[0];
    if (prefix) {
      remoteByFileId.set(prefix, entry);
    }
  }

  let uploadedCount = 0;
  let restoredCount = 0;

  for (const vf of binaryFiles) {
    const localBlob = await getLocalVaultBlob(vf.id);
    const remote = remoteByFileId.get(vf.id);

    if (localBlob && !remote) {
      await uploadMultipartBlob({
        accessToken,
        parentFolderId: vaultFolderId,
        fileName: getDriveVaultFileName(vf),
        mimeType:
          vf.mimeType || (vf.fileType === 'pdf' ? 'application/pdf' : 'image/jpeg'),
        blob: localBlob,
      });
      uploadedCount += 1;
    } else if (!localBlob && remote) {
      const res = await driveFetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(remote.id)}?alt=media`,
        accessToken,
      );
      if (res.ok) {
        const downloadedBlob = await res.blob();
        if (downloadedBlob.size > 0) {
          await saveLocalVaultBlob(
            vf.id,
            downloadedBlob,
            vf.mimeType || downloadedBlob.type || 'application/octet-stream',
          );
          restoredCount += 1;
        }
      }
    }
  }

  return { uploadedCount, restoredCount };
}
