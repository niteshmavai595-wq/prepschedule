import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Cloud,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  GraduationCap,
  HardDrive,
  Image as ImageIcon,
  KeyRound,
  Link2,
  Lock,
  Pencil,
  Play,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Unlock,
  Upload,
  Video,
  X,
} from 'lucide-react';
import {
  MAX_CLOUD_VAULT_BYTES,
  MAX_VAULT_FILE_BYTES,
  SUBJECT_COLORS,
  SubjectColor,
  VaultFile,
  VaultFileType,
  VaultFolder,
  VaultPinRecord,
  extractYouTubeEmbedUrl,
  formatVaultBytes,
  getColorTheme,
  getIsoDateOffset,
  sanitizePlainText,
  sanitizeSafeHttpUrl,
} from '../types/timetable';
import { hashPinSha256, verifyPinSha256 } from '../utils/cryptoSecurity';
import {
  resolveVaultFileUrl,
  uploadVaultMaterialBinary,
  validateVaultUploadFile,
} from '../utils/vaultStorage';

interface StudyVaultViewProps {
  uid: string | null;
  folders: VaultFolder[];
  files: VaultFile[];
  onCreateOrUpdateFolder: (
    folder: Omit<VaultFolder, 'ownerId'>,
    isNew: boolean,
  ) => Promise<void>;
  onDeleteFolder: (folder: VaultFolder) => Promise<void>;
  onSaveVaultFile: (file: Omit<VaultFile, 'ownerId'>) => Promise<void>;
  onDeleteVaultFile: (file: VaultFile) => Promise<void>;
  onNotify: (msg: string) => void;
  classModeActive?: boolean;
  onAttendMaterial?: (file: VaultFile) => void;
  onAttendLiveClass?: () => void;
  onEndClassAndResume?: () => void;
  vaultPinRecord?: VaultPinRecord | null;
  onSaveVaultPinRecord?: (record: VaultPinRecord | null) => Promise<void>;
}

export const StudyVaultView: React.FC<StudyVaultViewProps> = ({
  uid,
  folders,
  files,
  onCreateOrUpdateFolder,
  onDeleteFolder,
  onSaveVaultFile,
  onDeleteVaultFile,
  onNotify,
  classModeActive = false,
  onAttendMaterial,
  onAttendLiveClass,
  onEndClassAndResume,
  vaultPinRecord = null,
  onSaveVaultPinRecord,
}) => {
  const [selectedFolderId, setSelectedFolderId] = useState<string>(
    folders[0]?.id ?? '',
  );
  const [typeFilter, setTypeFilter] = useState<'all' | VaultFileType>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // 4-Digit Salted SHA-256 PIN Lock State
  const [vaultUnlocked, setVaultUnlocked] = useState<boolean>(() => !vaultPinRecord);
  const [unlockPinInput, setUnlockPinInput] = useState('');
  const [unlockError, setUnlockError] = useState('');
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [newPinInput, setNewPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [currentPinInput, setCurrentPinInput] = useState('');
  const [pinModalError, setPinModalError] = useState('');
  const [savingPin, setSavingPin] = useState(false);

  // Sync lock state when a PIN record arrives from Firestore / guest cache
  useEffect(() => {
    if (!vaultPinRecord) {
      setVaultUnlocked(true);
    } else {
      setVaultUnlocked(false);
    }
  }, [vaultPinRecord?.hashHex]);

  // Folder Modal State
  const [folderModal, setFolderModal] = useState<{
    open: boolean;
    editing: VaultFolder | null;
  }>({ open: false, editing: null });
  const [folderNameInput, setFolderNameInput] = useState('');
  const [teacherNameInput, setTeacherNameInput] = useState('');
  const [folderColorInput, setFolderColorInput] = useState<SubjectColor>('indigo');
  const [savingFolder, setSavingFolder] = useState(false);

  // Add Material Modal State
  const [materialModalOpen, setMaterialModalOpen] = useState(false);
  const [materialMode, setMaterialMode] = useState<'file' | 'video'>('file');
  const [pickedFile, setPickedFile] = useState<File | null>(null);
  const [materialTitle, setMaterialTitle] = useState('');
  const [materialNotes, setMaterialNotes] = useState('');
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadingMaterial, setUploadingMaterial] = useState(false);
  const [materialError, setMaterialError] = useState('');
  const filePickerRef = useRef<HTMLInputElement>(null);

  // Preview Modal State
  const [previewFile, setPreviewFile] = useState<VaultFile | null>(null);
  const [previewResolvedUrl, setPreviewResolvedUrl] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);

  // Keep selectedFolderId valid as folders load/change
  useEffect(() => {
    if (folders.length === 0) {
      setSelectedFolderId('');
      return;
    }
    if (!folders.some((f) => f.id === selectedFolderId)) {
      setSelectedFolderId(folders[0].id);
    }
  }, [folders, selectedFolderId]);

  // Resolve local/cloud URL when opening Preview Modal
  useEffect(() => {
    let cancelled = false;
    let objectUrlToRevoke = '';

    const loadPreview = async () => {
      if (!previewFile) {
        setPreviewResolvedUrl('');
        return;
      }
      if (previewFile.fileType === 'video') {
        setPreviewResolvedUrl(previewFile.url);
        return;
      }
      setPreviewLoading(true);
      try {
        const res = await resolveVaultFileUrl(previewFile);
        if (cancelled) {
          if (res.isObjectUrl && res.srcUrl) URL.revokeObjectURL(res.srcUrl);
          return;
        }
        if (res.isObjectUrl) objectUrlToRevoke = res.srcUrl;
        setPreviewResolvedUrl(res.srcUrl);
      } finally {
        if (!cancelled) setPreviewLoading(false);
      }
    };

    void loadPreview();
    return () => {
      cancelled = true;
      if (objectUrlToRevoke) {
        URL.revokeObjectURL(objectUrlToRevoke);
      }
    };
  }, [previewFile]);

  // Dynamic Storage Calculations
  const storageStats = useMemo(() => {
    const totalBytesUsed = files.reduce((sum, f) => sum + Math.max(0, f.sizeBytes), 0);
    const usedRatio = Math.min(1, totalBytesUsed / MAX_CLOUD_VAULT_BYTES);
    const usedPercent = Math.round(usedRatio * 10000) / 100;
    const visualBarPercent =
      totalBytesUsed === 0 ? 0 : Math.max(2, Math.min(100, usedRatio * 100));

    const folderMap = new Map<string, { count: number; bytes: number }>();
    for (const f of files) {
      const curr = folderMap.get(f.folderId) ?? { count: 0, bytes: 0 };
      curr.count += 1;
      curr.bytes += Math.max(0, f.sizeBytes);
      folderMap.set(f.folderId, curr);
    }

    const breakdown = folders.map((folder) => {
      const entry = folderMap.get(folder.id) ?? { count: 0, bytes: 0 };
      const shareOfUsed =
        totalBytesUsed > 0 ? Math.round((entry.bytes / totalBytesUsed) * 100) : 0;
      return {
        folder,
        count: entry.count,
        bytes: entry.bytes,
        shareOfUsed,
      };
    });

    return {
      totalBytesUsed,
      remainingBytes: Math.max(0, MAX_CLOUD_VAULT_BYTES - totalBytesUsed),
      usedPercent,
      visualBarPercent,
      breakdown,
    };
  }, [folders, files]);

  const activeFolder = folders.find((f) => f.id === selectedFolderId) ?? null;

  const filteredFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return files
      .filter((f) => f.folderId === selectedFolderId)
      .filter((f) => (typeFilter === 'all' ? true : f.fileType === typeFilter))
      .filter((f) => {
        if (!q) return true;
        return (
          f.name.toLowerCase().includes(q) ||
          f.notes.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.uploadDate.localeCompare(a.uploadDate));
  }, [files, selectedFolderId, typeFilter, searchQuery]);

  const openNewFolderModal = () => {
    setFolderNameInput('');
    setTeacherNameInput('');
    setFolderColorInput('indigo');
    setFolderModal({ open: true, editing: null });
  };

  const openRenameFolderModal = (folder: VaultFolder) => {
    setFolderNameInput(folder.name);
    setTeacherNameInput(folder.teacherName);
    setFolderColorInput(folder.color);
    setFolderModal({ open: true, editing: folder });
  };

  const handleSaveFolderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = sanitizePlainText(folderNameInput, 100);
    if (!cleanName) return;
    setSavingFolder(true);
    try {
      const editing = folderModal.editing;
      const folderId =
        editing?.id ?? `folder_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      await onCreateOrUpdateFolder(
        {
          id: folderId,
          name: cleanName,
          teacherName: sanitizePlainText(teacherNameInput, 100),
          color: folderColorInput,
          isStarter: editing?.isStarter ?? false,
        },
        !editing,
      );
      setSelectedFolderId(folderId);
      setFolderModal({ open: false, editing: null });
      onNotify(editing ? 'Teacher folder updated!' : 'New teacher folder created!');
    } finally {
      setSavingFolder(false);
    }
  };

  const handleDeleteFolderClick = async (folder: VaultFolder) => {
    const count = files.filter((f) => f.folderId === folder.id).length;
    await onDeleteFolder(folder);
    onNotify(
      count > 0
        ? `Deleted "${folder.name}" and ${count} saved file(s).`
        : `Deleted folder "${folder.name}".`,
    );
  };

  const openAddMaterialModal = (mode: 'file' | 'video' = 'file') => {
    setMaterialMode(mode);
    setPickedFile(null);
    setMaterialTitle('');
    setMaterialNotes('');
    setVideoUrlInput('');
    setUploadProgress(0);
    setMaterialError('');
    setMaterialModalOpen(true);
  };

  const handleFileInputSelect = (file: File | undefined) => {
    if (!file) return;
    const validation = validateVaultUploadFile(file);
    if (!validation.valid) {
      setMaterialError(validation.error || 'Unsupported file.');
      return;
    }

    setMaterialError('');
    setPickedFile(file);
    if (!materialTitle.trim()) {
      setMaterialTitle(sanitizePlainText(file.name.replace(/\.[^.]+$/, ''), 150));
    }
  };

  const handleSaveMaterialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFolder) {
      setMaterialError('Please select or create a teacher folder first.');
      return;
    }

    setMaterialError('');
    setUploadingMaterial(true);

    try {
      const fileId = `vfile_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const todayIso = getIsoDateOffset(0);

      if (materialMode === 'file') {
        if (!pickedFile) {
          setMaterialError('Choose a PDF or class image file to upload.');
          setUploadingMaterial(false);
          return;
        }
        const validation = validateVaultUploadFile(pickedFile);
        if (!validation.valid || !validation.fileType) {
          setMaterialError(
            validation.error ||
              `Please choose a valid .pdf, .png, or .jpg file under ${formatVaultBytes(MAX_VAULT_FILE_BYTES)}.`,
          );
          setUploadingMaterial(false);
          return;
        }

        const fileType = validation.fileType;
        const displayName =
          sanitizePlainText(materialTitle || pickedFile.name, 160) || 'Study Material';
        const cleanNotes = sanitizePlainText(materialNotes, 600);

        const uploaded = await uploadVaultMaterialBinary({
          uid,
          folderId: activeFolder.id,
          fileId,
          file: pickedFile,
          onProgress: setUploadProgress,
        });

        await onSaveVaultFile({
          id: fileId,
          folderId: activeFolder.id,
          name: displayName,
          fileType,
          mimeType:
            pickedFile.type || (fileType === 'pdf' ? 'application/pdf' : 'image/jpeg'),
          sizeBytes: Math.max(0, Math.round(pickedFile.size)),
          url: uploaded.url,
          storagePath: uploaded.storagePath,
          storageMode: uploaded.storageMode,
          notes: cleanNotes,
          uploadDate: todayIso,
        });

        onNotify(
          uploaded.storageMode === 'firebase-storage'
            ? `"${displayName}" uploaded to Cloud Storage!`
            : `"${displayName}" saved to Device Vault & synced!`,
        );
      } else {
        const safeUrl = sanitizeSafeHttpUrl(videoUrlInput);
        if (!safeUrl) {
          setMaterialError('Enter a valid http:// or https:// YouTube or online class URL.');
          setUploadingMaterial(false);
          return;
        }
        const title = sanitizePlainText(materialTitle, 160) || 'Online Class Video';
        const cleanNotes = sanitizePlainText(materialNotes, 600);

        await onSaveVaultFile({
          id: fileId,
          folderId: activeFolder.id,
          name: title,
          fileType: 'video',
          mimeType: 'video/youtube',
          sizeBytes: 0,
          url: safeUrl,
          storagePath: '',
          storageMode: 'external-link',
          notes: cleanNotes,
          uploadDate: todayIso,
        });

        onNotify(`Saved class video "${title}"!`);
      }

      setMaterialModalOpen(false);
    } catch (err) {
      setMaterialError(
        err instanceof Error ? err.message : 'Unable to save study material.',
      );
    } finally {
      setUploadingMaterial(false);
    }
  };

  const handleDownloadFile = async (file: VaultFile) => {
    if (file.fileType === 'video') {
      const safe = sanitizeSafeHttpUrl(file.url);
      if (safe) {
        const link = document.createElement('a');
        link.href = safe;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
      return;
    }

    const res = await resolveVaultFileUrl(file);
    if (!res.srcUrl) {
      onNotify('File binary is not available on this device yet.');
      return;
    }
    const a = document.createElement('a');
    a.href = res.srcUrl;
    const ext =
      file.fileType === 'pdf'
        ? '.pdf'
        : file.mimeType.includes('png')
          ? '.png'
          : '.jpg';
    const hasExt = /\.(pdf|png|jpg|jpeg)$/i.test(file.name);
    a.download = hasExt ? file.name : `${file.name}${ext}`;
    if (!res.isObjectUrl) {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    if (res.isObjectUrl) {
      window.setTimeout(() => URL.revokeObjectURL(res.srcUrl), 1500);
    }
  };

  const handleUnlockVaultSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vaultPinRecord) {
      setVaultUnlocked(true);
      return;
    }
    const clean = unlockPinInput.trim();
    if (!/^\d{4}$/.test(clean)) {
      setUnlockError('Enter your 4-digit Study Vault PIN.');
      return;
    }
    const ok = await verifyPinSha256(clean, vaultPinRecord);
    if (!ok) {
      setUnlockError('Incorrect 4-digit PIN. Please try again.');
      return;
    }
    setUnlockPinInput('');
    setUnlockError('');
    setVaultUnlocked(true);
    onNotify('Study Vault unlocked.');
  };

  const handleSetOrRemovePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveVaultPinRecord) return;
    setPinModalError('');
    setSavingPin(true);
    try {
      if (vaultPinRecord) {
        if (!/^\d{4}$/.test(currentPinInput.trim())) {
          setPinModalError('Enter your current 4-digit PIN first.');
          setSavingPin(false);
          return;
        }
        const ok = await verifyPinSha256(currentPinInput.trim(), vaultPinRecord);
        if (!ok) {
          setPinModalError('Current PIN is incorrect.');
          setSavingPin(false);
          return;
        }
      }

      if (!newPinInput.trim()) {
        if (!vaultPinRecord) {
          setPinModalError('Enter a 4-digit PIN.');
          setSavingPin(false);
          return;
        }
        await onSaveVaultPinRecord(null);
        setPinModalOpen(false);
        setVaultUnlocked(true);
        onNotify('Study Vault 4-digit PIN removed.');
        return;
      }

      if (!/^\d{4}$/.test(newPinInput.trim())) {
        setPinModalError('Study Vault PIN must be exactly 4 digits.');
        setSavingPin(false);
        return;
      }
      if (newPinInput.trim() !== confirmPinInput.trim()) {
        setPinModalError('PIN confirmation does not match.');
        setSavingPin(false);
        return;
      }

      const hashed = await hashPinSha256(newPinInput.trim());
      await onSaveVaultPinRecord(hashed);
      setNewPinInput('');
      setConfirmPinInput('');
      setCurrentPinInput('');
      setPinModalOpen(false);
      setVaultUnlocked(true);
      onNotify('Study Vault 4-digit PIN enabled (SHA-256 protected)!');
    } catch (err) {
      setPinModalError(
        err instanceof Error ? err.message : 'Unable to update Study Vault PIN.',
      );
    } finally {
      setSavingPin(false);
    }
  };

  const youtubeEmbedUrl =
    previewFile?.fileType === 'video'
      ? extractYouTubeEmbedUrl(previewFile.url)
      : null;

  if (vaultPinRecord && !vaultUnlocked) {
    return (
      <div className="max-w-md mx-auto my-8 tactile-card theme-surface border rounded-2xl p-6 sm:p-7 space-y-5 text-center">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-accent-soft border border-accent/40 flex items-center justify-center">
          <Lock className="w-7 h-7 text-accent" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-lg font-bold theme-text">
            Study Vault PIN Locked
          </h1>
          <p className="text-xs theme-muted leading-relaxed">
            Enter your 4-digit Study Vault PIN to access teacher folders, PDFs, and class notes.
          </p>
        </div>

        <form onSubmit={(e) => void handleUnlockVaultSubmit(e)} className="space-y-3 text-left">
          <input
            type="password"
            inputMode="numeric"
            maxLength={4}
            autoFocus
            value={unlockPinInput}
            onChange={(e) => setUnlockPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder="Enter 4-digit PIN"
            className="w-full px-4 py-3 text-center font-mono text-lg tracking-[0.4em] theme-inset border rounded-xl theme-text"
          />
          {unlockError && (
            <p className="text-xs text-rose-500 font-medium text-center">{unlockError}</p>
          )}
          <button
            type="submit"
            disabled={unlockPinInput.length !== 4}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold btn-accent rounded-xl disabled:opacity-50"
          >
            <Unlock className="w-4 h-4" />
            <span>Unlock Study Vault</span>
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. Prominent 3D Storage Meter Card */}
      <div className="tactile-card theme-surface border rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-accent-soft border border-accent/40 flex items-center justify-center shrink-0">
              <HardDrive className="w-6 h-6 text-accent" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-bold theme-text tracking-tight">
                  Study Vault &amp; Cloud Storage Meter
                </h1>
                <span className="text-xs font-mono font-semibold text-accent">
                  &middot; 5.0 GB Free Plan
                </span>
              </div>
              <p className="text-xs theme-muted mt-0.5">
                Organize teacher-wise PDFs, handwritten notes, board photos &amp; online class links
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onSaveVaultPinRecord && (
              <div className="flex items-center gap-1.5">
                {vaultPinRecord && (
                  <button
                    type="button"
                    onClick={() => {
                      setVaultUnlocked(false);
                      setUnlockPinInput('');
                      setUnlockError('');
                    }}
                    className="tactile-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold theme-inset border rounded-xl theme-text hover:border-accent whitespace-nowrap"
                  >
                    <Lock className="w-3.5 h-3.5 text-amber-500" />
                    <span>Lock Vault</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setNewPinInput('');
                    setConfirmPinInput('');
                    setCurrentPinInput('');
                    setPinModalError('');
                    setPinModalOpen(true);
                  }}
                  className="tactile-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold theme-inset border rounded-xl theme-text hover:border-accent whitespace-nowrap"
                >
                  <KeyRound className="w-3.5 h-3.5 text-accent" />
                  <span>{vaultPinRecord ? 'Manage PIN' : 'Set 4-Digit PIN'}</span>
                </button>
              </div>
            )}

            <div className="theme-inset border rounded-xl px-4 py-2.5 text-left md:text-right">
              <p className="font-mono text-base sm:text-lg font-bold theme-text tabular-nums">
                {formatVaultBytes(storageStats.totalBytesUsed)} / 5.0 GB Used
              </p>
              <p className="text-[11px] theme-muted font-mono tabular-nums">
                {storageStats.usedPercent.toFixed(2)}% used &middot;{' '}
                {formatVaultBytes(storageStats.remainingBytes)} remaining &middot;{' '}
                {files.length} {files.length === 1 ? 'item' : 'items'}
              </p>
            </div>
          </div>
        </div>

        {/* Glowing Recessed 3D Storage Meter Bar */}
        <div className="space-y-2">
          <div
            role="progressbar"
            aria-label="Study Vault Cloud Storage Usage"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(storageStats.usedPercent)}
            className="score-3d-track h-3.5 bg-black/15 dark:bg-white/10 rounded-full overflow-hidden"
          >
            <div
              className="score-3d-fill h-full bg-accent-solid rounded-full transition-all duration-300"
              style={{ width: `${storageStats.visualBarPercent}%` }}
            />
          </div>
        </div>

        {/* Folder-Wise Storage Breakdown */}
        {storageStats.breakdown.length > 0 && (
          <div className="pt-3 border-t theme-border space-y-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider theme-muted">
              Folder-Wise Storage Breakdown
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
              {storageStats.breakdown.map(({ folder, count, bytes, shareOfUsed }) => {
                const color = getColorTheme(folder.color);
                return (
                  <button
                    key={folder.id}
                    type="button"
                    onClick={() => setSelectedFolderId(folder.id)}
                    className={`tactile-btn text-left theme-inset border rounded-xl p-3 space-y-2 transition-all ${
                      selectedFolderId === folder.id
                        ? 'border-accent ring-1 ring-amber-400/50'
                        : 'hover:border-accent/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${color.swatch}`} />
                        <span className="text-xs font-semibold theme-text truncate">
                          {folder.name}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] font-semibold theme-text tabular-nums shrink-0">
                        {formatVaultBytes(bytes)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] theme-muted font-mono tabular-nums">
                      <span>
                        {count} {count === 1 ? 'file' : 'files'}
                      </span>
                      <span>{shareOfUsed}% of used</span>
                    </div>
                    <div className="h-1.5 bg-black/15 dark:bg-white/10 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${color.bar} rounded-full transition-all duration-300`}
                        style={{
                          width: `${bytes > 0 ? Math.max(8, shareOfUsed) : 0}%`,
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 2. Teacher Folders Section */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold theme-text">
              Teacher &amp; Subject Folders ({folders.length})
            </h2>
            <p className="text-xs theme-muted">
              Click any teacher folder to view notes, upload PDFs, class images, or video lectures
            </p>
          </div>
          <button
            type="button"
            onClick={openNewFolderModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold btn-accent rounded-xl whitespace-nowrap shrink-0"
          >
            <FolderPlus className="w-4 h-4 shrink-0" />
            <span>+ New Teacher Folder</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {folders.map((folder) => {
            const color = getColorTheme(folder.color);
            const isSelected = folder.id === selectedFolderId;
            const folderFiles = files.filter((f) => f.folderId === folder.id);
            const folderBytes = folderFiles.reduce((s, f) => s + f.sizeBytes, 0);

            return (
              <div
                key={folder.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedFolderId(folder.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedFolderId(folder.id);
                  }
                }}
                className={`tactile-card theme-surface border rounded-2xl overflow-hidden cursor-pointer flex flex-col justify-between transition-all ${
                  isSelected
                    ? 'border-accent ring-2 ring-amber-400/50'
                    : 'hover:border-accent/60'
                }`}
              >
                <div className={`h-1.5 w-full ${color.bar}`} />
                <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl ${color.surface} border ${color.border} flex items-center justify-center shrink-0`}
                      >
                        {isSelected ? (
                          <FolderOpen className={`w-4 h-4 ${color.muted}`} />
                        ) : (
                          <Folder className={`w-4 h-4 ${color.muted}`} />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold theme-text leading-snug line-clamp-2">
                          {folder.name}
                        </h3>
                        {folder.teacherName && (
                          <p className="text-[11px] theme-muted truncate mt-0.5">
                            {folder.teacherName}
                          </p>
                        )}
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-0.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        aria-label={`Rename ${folder.name}`}
                        onClick={() => openRenameFolderModal(folder)}
                        className="p-1.5 theme-muted hover:theme-text rounded-md transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${folder.name}`}
                        onClick={() => void handleDeleteFolderClick(folder)}
                        className="p-1.5 theme-muted hover:text-rose-500 rounded-md transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="pt-2 border-t theme-border flex items-center justify-between text-[11px] font-mono tabular-nums theme-muted">
                    <span>
                      {folderFiles.length}{' '}
                      {folderFiles.length === 1 ? 'material' : 'materials'}
                    </span>
                    <span className="font-semibold theme-text">
                      {formatVaultBytes(folderBytes)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Active Folder Materials Workspace */}
      {activeFolder ? (
        <div className="tactile-card theme-surface border rounded-2xl p-5 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <FolderOpen className="w-5 h-5 text-accent shrink-0" />
                <h2 className="text-lg font-bold theme-text truncate">
                  {activeFolder.name}
                </h2>
              </div>
              <p className="text-xs theme-muted">
                {activeFolder.teacherName || 'Custom Teacher Folder'} &middot;{' '}
                <span className="font-mono tabular-nums">
                  {filteredFiles.length} shown
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onAttendLiveClass && (
                <button
                  type="button"
                  onClick={onAttendLiveClass}
                  className="tactile-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold theme-inset border border-accent/50 text-accent rounded-xl hover:bg-accent-soft whitespace-nowrap"
                >
                  <GraduationCap className="w-4 h-4 shrink-0" />
                  <span>+ Attend Live / Recorded Class</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => openAddMaterialModal('file')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold btn-accent rounded-xl whitespace-nowrap"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>+ Add Material</span>
              </button>
              <button
                type="button"
                onClick={() => openAddMaterialModal('video')}
                className="tactile-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold theme-inset border theme-text rounded-xl hover:border-accent whitespace-nowrap"
              >
                <Video className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                <span>+ Video Link</span>
              </button>
            </div>
          </div>

          {/* Filter & Search Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t theme-border">
            <div className="inline-flex items-center gap-1 p-1 theme-inset border rounded-xl overflow-x-auto">
              {(
                [
                  { id: 'all', label: 'All Files' },
                  { id: 'pdf', label: 'PDFs' },
                  { id: 'image', label: 'Images' },
                  { id: 'video', label: 'Videos' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTypeFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    typeFilter === tab.id
                      ? 'theme-surface theme-text border shadow-xs'
                      : 'theme-muted hover:opacity-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative flex-1 sm:max-w-xs">
              <Search className="w-3.5 h-3.5 theme-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search notes or filename..."
                className="w-full pl-8 pr-3 py-1.5 text-xs theme-inset border rounded-lg theme-text placeholder:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              />
            </div>
          </div>

          {/* File List */}
          {filteredFiles.length === 0 ? (
            <div className="theme-inset border rounded-xl p-8 text-center space-y-3">
              <p className="text-sm font-medium theme-text">
                No study materials in {activeFolder.name} yet
              </p>
              <p className="text-xs theme-muted max-w-md mx-auto">
                Upload class PDFs (.pdf), handwritten board notes (.png / .jpg), or save YouTube lecture links with topic notes.
              </p>
              <button
                type="button"
                onClick={() => openAddMaterialModal('file')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold btn-accent rounded-xl"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload First Material</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredFiles.map((file) => {
                const TypeIcon =
                  file.fileType === 'pdf'
                    ? FileText
                    : file.fileType === 'image'
                      ? ImageIcon
                      : Video;

                const iconAccent =
                  file.fileType === 'pdf'
                    ? 'text-rose-500 bg-rose-500/15 border-rose-500/30'
                    : file.fileType === 'image'
                      ? 'text-cyan-500 bg-cyan-500/15 border-cyan-500/30'
                      : 'text-amber-500 bg-amber-500/15 border-amber-500/30';

                return (
                  <div
                    key={file.id}
                    className="tactile-card theme-inset border rounded-xl p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${iconAccent}`}
                      >
                        <TypeIcon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <h3 className="text-sm font-semibold theme-text truncate">
                          {file.name}
                        </h3>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] theme-muted font-mono tabular-nums">
                          <span>{file.fileType.toUpperCase()}</span>
                          <span aria-hidden="true">&middot;</span>
                          <span>
                            {file.fileType === 'video'
                              ? 'Class Video Link'
                              : formatVaultBytes(file.sizeBytes)}
                          </span>
                          <span aria-hidden="true">&middot;</span>
                          <span>{file.uploadDate}</span>
                          <span aria-hidden="true">&middot;</span>
                          <span className="inline-flex items-center gap-1">
                            {file.storageMode === 'firebase-storage' ? (
                              <>
                                <Cloud className="w-3 h-3 text-emerald-500" />
                                <span>Cloud</span>
                              </>
                            ) : file.storageMode === 'external-link' ? (
                              <>
                                <Link2 className="w-3 h-3 text-amber-500" />
                                <span>Link</span>
                              </>
                            ) : (
                              <>
                                <HardDrive className="w-3 h-3 text-cyan-500" />
                                <span>Device Vault</span>
                              </>
                            )}
                          </span>
                        </div>
                        {file.notes && (
                          <p className="text-xs theme-muted leading-relaxed pt-1">
                            {file.notes}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t theme-border">
                      <button
                        type="button"
                        onClick={() => {
                          onAttendMaterial?.(file);
                          setPreviewFile(file);
                        }}
                        className="tactile-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold theme-surface border theme-text rounded-lg hover:border-accent whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5 text-accent" />
                        <span>Preview</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onAttendMaterial?.(file);
                          void handleDownloadFile(file);
                        }}
                        className="tactile-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold theme-surface border theme-text rounded-lg hover:border-accent whitespace-nowrap"
                      >
                        {file.fileType === 'video' ? (
                          <>
                            <ExternalLink className="w-3.5 h-3.5 text-emerald-500" />
                            <span>Open</span>
                          </>
                        ) : (
                          <>
                            <Download className="w-3.5 h-3.5 text-emerald-500" />
                            <span>Download</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        aria-label={`Delete ${file.name}`}
                        onClick={() => {
                          void onDeleteVaultFile(file);
                          onNotify(`Removed "${file.name}".`);
                        }}
                        className="tactile-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-rose-500 theme-surface border rounded-lg hover:bg-rose-500/10 whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="tactile-card theme-surface border rounded-2xl p-10 text-center space-y-3">
          <p className="text-sm theme-muted">
            Create a teacher folder to start storing PDFs, class notes, and lecture links.
          </p>
          <button
            type="button"
            onClick={openNewFolderModal}
            className="px-4 py-2 text-xs font-semibold btn-accent rounded-xl"
          >
            + New Teacher Folder
          </button>
        </div>
      )}

      {/* Modal 1: Create / Rename Teacher Folder */}
      {folderModal.open && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setFolderModal({ open: false, editing: null })}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="vault-folder-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="theme-surface border rounded-2xl w-full max-w-md shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b theme-border flex items-center justify-between">
              <h2 id="vault-folder-modal-title" className="text-base font-bold theme-text">
                {folderModal.editing ? 'Rename Teacher Folder' : 'New Teacher Folder'}
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setFolderModal({ open: false, editing: null })}
                className="p-1.5 theme-inset border rounded-lg theme-text tactile-btn"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveFolderSubmit(e)} className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold theme-text">
                  Folder / Subject Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={folderNameInput}
                  onChange={(e) => setFolderNameInput(e.target.value)}
                  placeholder="e.g. Polity - Khan Sir / Laxmikant"
                  className="w-full px-3 py-2 text-sm theme-inset border rounded-lg theme-text"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold theme-text">
                  Teacher / Topic Subtitle
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={teacherNameInput}
                  onChange={(e) => setTeacherNameInput(e.target.value)}
                  placeholder="e.g. Foundation Batch PDFs & Class Notes"
                  className="w-full px-3 py-2 text-sm theme-inset border rounded-lg theme-text"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold theme-text">
                  Folder Accent Color
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {SUBJECT_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setFolderColorInput(c.id)}
                      className={`tactile-btn flex items-center gap-2 px-2.5 py-2 rounded-lg border text-xs font-medium ${
                        folderColorInput === c.id
                          ? 'border-accent bg-accent-soft theme-text'
                          : 'theme-inset theme-muted'
                      }`}
                    >
                      <span className={`w-3 h-3 rounded-xs shrink-0 ${c.swatch}`} />
                      <span className="truncate">{c.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t theme-border flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setFolderModal({ open: false, editing: null })}
                  className="tactile-btn px-4 py-2 text-xs font-semibold theme-inset border rounded-lg theme-text"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingFolder || !folderNameInput.trim()}
                  className="px-4 py-2 text-xs font-semibold btn-accent rounded-lg disabled:opacity-50"
                >
                  {savingFolder ? 'Saving...' : 'Save Folder'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: + Add Material (PDF / Class Image / Video Link) */}
      {materialModalOpen && activeFolder && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !uploadingMaterial && setMaterialModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="vault-material-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="theme-surface border rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b theme-border flex items-center justify-between">
              <div className="min-w-0">
                <h2 id="vault-material-modal-title" className="text-base font-bold theme-text">
                  Add Study Material
                </h2>
                <p className="text-xs theme-muted truncate">
                  Saving into {activeFolder.name}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                disabled={uploadingMaterial}
                onClick={() => setMaterialModalOpen(false)}
                className="p-1.5 theme-inset border rounded-lg theme-text tactile-btn"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveMaterialSubmit(e)} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-1.5 p-1 theme-inset border rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setMaterialMode('file');
                    setMaterialError('');
                  }}
                  className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
                    materialMode === 'file'
                      ? 'theme-surface theme-text border shadow-xs'
                      : 'theme-muted'
                  }`}
                >
                  PDF / Class Image
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMaterialMode('video');
                    setMaterialError('');
                  }}
                  className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
                    materialMode === 'video'
                      ? 'theme-surface theme-text border shadow-xs'
                      : 'theme-muted'
                  }`}
                >
                  YouTube / Video Link
                </button>
              </div>

              {materialMode === 'file' ? (
                <div className="space-y-3">
                  <input
                    ref={filePickerRef}
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                    className="hidden"
                    onChange={(e) => handleFileInputSelect(e.target.files?.[0])}
                  />
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => filePickerRef.current?.click()}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        filePickerRef.current?.click();
                      }
                    }}
                    className="theme-inset border-2 border-dashed border-accent/50 rounded-xl p-6 text-center cursor-pointer hover:border-accent transition-colors space-y-2"
                  >
                    <Upload className="w-7 h-7 text-accent mx-auto" />
                    {pickedFile ? (
                      <>
                        <p className="text-sm font-semibold theme-text break-words">
                          {pickedFile.name}
                        </p>
                        <p className="text-xs font-mono theme-muted tabular-nums">
                          {formatVaultBytes(pickedFile.size)} &middot; Click to change file
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="text-sm font-semibold theme-text">
                          Click to choose PDF or Class Image
                        </p>
                        <p className="text-xs theme-muted">
                          Supports .pdf, .png, .jpg, .jpeg — synced to Cloud Storage with offline Device Vault fallback
                        </p>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold theme-text">
                    YouTube or Online Class URL
                  </label>
                  <input
                    type="url"
                    required
                    maxLength={1200}
                    value={videoUrlInput}
                    onChange={(e) => setVideoUrlInput(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="w-full px-3 py-2 text-sm theme-inset border rounded-lg theme-text"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold theme-text">
                  Material Title
                </label>
                <input
                  type="text"
                  required={materialMode === 'video'}
                  maxLength={160}
                  value={materialTitle}
                  onChange={(e) => setMaterialTitle(e.target.value)}
                  placeholder={
                    materialMode === 'file'
                      ? 'e.g. Trigonometry Sheet 04 - Gagan Pratap'
                      : 'e.g. Current Affairs Marathon Revision'
                  }
                  className="w-full px-3 py-2 text-sm theme-inset border rounded-lg theme-text"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold theme-text">
                  Topic / Revision Notes (Optional)
                </label>
                <textarea
                  rows={3}
                  maxLength={600}
                  value={materialNotes}
                  onChange={(e) => setMaterialNotes(e.target.value)}
                  placeholder="Key formulas, timestamp markers, or pages to revise before mock test..."
                  className="w-full px-3 py-2 text-xs theme-inset border rounded-lg theme-text resize-y"
                />
              </div>

              {uploadingMaterial && materialMode === 'file' && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-mono theme-muted tabular-nums">
                    <span>Uploading to Study Vault...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="score-3d-track h-2.5 bg-black/15 dark:bg-white/10 rounded-full overflow-hidden">
                    <div
                      className="score-3d-fill h-full bg-accent-solid rounded-full transition-all duration-200"
                      style={{ width: `${Math.max(8, uploadProgress)}%` }}
                    />
                  </div>
                </div>
              )}

              {materialError && (
                <p className="text-xs font-medium text-rose-500">{materialError}</p>
              )}

              <div className="pt-2 border-t theme-border flex justify-end gap-2.5">
                <button
                  type="button"
                  disabled={uploadingMaterial}
                  onClick={() => setMaterialModalOpen(false)}
                  className="tactile-btn px-4 py-2 text-xs font-semibold theme-inset border rounded-lg theme-text disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploadingMaterial}
                  className="px-4 py-2 text-xs font-semibold btn-accent rounded-lg disabled:opacity-50"
                >
                  {uploadingMaterial ? 'Saving...' : 'Save Material'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 3: In-App Material Preview Modal (Images, PDFs, YouTube Videos) */}
      {previewFile && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={() => setPreviewFile(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="vault-preview-title"
            onClick={(e) => e.stopPropagation()}
            className="theme-surface border rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="px-5 py-3.5 border-b theme-border flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h2 id="vault-preview-title" className="text-sm sm:text-base font-bold theme-text truncate">
                  {previewFile.name}
                </h2>
                <p className="text-[11px] font-mono theme-muted tabular-nums">
                  {previewFile.fileType.toUpperCase()} &middot;{' '}
                  {previewFile.fileType === 'video'
                    ? 'Online Lecture'
                    : formatVaultBytes(previewFile.sizeBytes)}{' '}
                  &middot; {previewFile.uploadDate}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {classModeActive && onEndClassAndResume && (
                  <button
                    type="button"
                    onClick={() => {
                      onEndClassAndResume();
                      setPreviewFile(null);
                    }}
                    className="tactile-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Class Over &mdash; Resume Self-Study Timer</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleDownloadFile(previewFile)}
                  className="tactile-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold btn-accent rounded-lg whitespace-nowrap"
                >
                  {previewFile.fileType === 'video' ? (
                    <>
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open Link</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-3.5 h-3.5" />
                      <span>Download</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  aria-label="Close preview"
                  onClick={() => setPreviewFile(null)}
                  className="p-2 theme-inset border rounded-lg theme-text tactile-btn"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-4 sm:p-5 space-y-4">
              {previewLoading ? (
                <div className="h-72 theme-inset border rounded-xl flex items-center justify-center text-xs theme-muted">
                  Loading study material...
                </div>
              ) : previewFile.fileType === 'image' ? (
                previewResolvedUrl ? (
                  <div className="theme-inset border rounded-xl p-2 flex items-center justify-center bg-black/20">
                    <img
                      src={previewResolvedUrl}
                      alt={previewFile.name}
                      referrerPolicy="no-referrer"
                      className="max-h-[68vh] w-auto object-contain rounded-lg"
                    />
                  </div>
                ) : (
                  <div className="h-64 theme-inset border rounded-xl flex items-center justify-center text-xs theme-muted">
                    Image preview unavailable on this device.
                  </div>
                )
              ) : previewFile.fileType === 'pdf' ? (
                previewResolvedUrl ? (
                  <div className="space-y-2.5">
                    <iframe
                      src={previewResolvedUrl}
                      title={previewFile.name}
                      className="w-full h-[65vh] rounded-xl border theme-border bg-white"
                    />
                    <p className="text-[11px] theme-muted text-center">
                      If your mobile browser doesn&apos;t display inline PDFs, tap Download above to open it directly.
                    </p>
                  </div>
                ) : (
                  <div className="h-64 theme-inset border rounded-xl flex items-center justify-center text-xs theme-muted">
                    PDF file unavailable on this device.
                  </div>
                )
              ) : youtubeEmbedUrl ? (
                <div className="aspect-video w-full rounded-xl overflow-hidden border theme-border bg-black">
                  <iframe
                    src={youtubeEmbedUrl}
                    title={previewFile.name}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="w-full h-full"
                  />
                </div>
              ) : (
                <div className="theme-inset border rounded-xl p-8 text-center space-y-3">
                  <Video className="w-8 h-8 text-accent mx-auto" />
                  <p className="text-sm font-semibold theme-text">
                    External Class Lecture Link
                  </p>
                  <p className="text-xs theme-muted break-all">{previewFile.url}</p>
                  <a
                    href={sanitizeSafeHttpUrl(previewFile.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold btn-accent rounded-lg"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open Video Lecture</span>
                  </a>
                </div>
              )}

              {previewFile.notes && (
                <div className="theme-inset border rounded-xl p-3.5 space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
                    Topic &amp; Revision Notes
                  </p>
                  <p className="text-xs theme-text leading-relaxed whitespace-pre-wrap">
                    {previewFile.notes}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal 4: 4-Digit Study Vault PIN Security (Salted SHA-256) */}
      {pinModalOpen && onSaveVaultPinRecord && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPinModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="vault-pin-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="theme-surface border rounded-2xl w-full max-w-md shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b theme-border flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-accent" />
                <h2 id="vault-pin-modal-title" className="text-base font-bold theme-text">
                  Study Vault 4-Digit PIN
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close PIN modal"
                onClick={() => setPinModalOpen(false)}
                className="p-1.5 theme-inset border rounded-lg theme-text tactile-btn"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSetOrRemovePinSubmit(e)} className="p-5 space-y-4">
              <p className="text-xs theme-muted leading-relaxed">
                {vaultPinRecord
                  ? 'Your Study Vault PIN is hashed using salted SHA-256. Enter your current PIN to change or remove it (leave new PIN blank to remove).'
                  : 'Set a 4-digit PIN to lock your Study Vault folders and files. Stored only as a salted SHA-256 hash.'}
              </p>

              {vaultPinRecord && (
                <div className="space-y-1">
                  <label className="block text-xs font-semibold theme-text">
                    Current 4-Digit PIN
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    required
                    value={currentPinInput}
                    onChange={(e) =>
                      setCurrentPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))
                    }
                    placeholder="••••"
                    className="w-full px-3 py-2 text-sm font-mono tracking-widest theme-inset border rounded-lg theme-text"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-xs font-semibold theme-text">
                  {vaultPinRecord ? 'New 4-Digit PIN (leave blank to remove PIN)' : 'New 4-Digit PIN'}
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  required={!vaultPinRecord}
                  value={newPinInput}
                  onChange={(e) =>
                    setNewPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))
                  }
                  placeholder="4 digits"
                  className="w-full px-3 py-2 text-sm font-mono tracking-widest theme-inset border rounded-lg theme-text"
                />
              </div>

              {newPinInput && (
                <div className="space-y-1">
                  <label className="block text-xs font-semibold theme-text">
                    Confirm 4-Digit PIN
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    required
                    value={confirmPinInput}
                    onChange={(e) =>
                      setConfirmPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))
                    }
                    placeholder="Repeat 4 digits"
                    className="w-full px-3 py-2 text-sm font-mono tracking-widest theme-inset border rounded-lg theme-text"
                  />
                </div>
              )}

              {pinModalError && (
                <p className="text-xs text-rose-500 font-medium">{pinModalError}</p>
              )}

              <div className="pt-2 border-t theme-border flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPinModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold theme-inset border rounded-lg theme-text"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPin}
                  className="px-4 py-2 text-xs font-semibold btn-accent rounded-lg disabled:opacity-50"
                >
                  {savingPin
                    ? 'Saving...'
                    : vaultPinRecord && !newPinInput
                      ? 'Remove PIN'
                      : 'Save 4-Digit PIN'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
