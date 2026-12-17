import { useEffect, useMemo, useRef, useState } from 'react';
import { GraduationCap, Play } from 'lucide-react';
import {
  GoogleAuthProvider,
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  clearDriveAccessToken,
  db,
  getDriveAccessToken,
  googleProvider,
  handleFirestoreError,
  requestGoogleDriveAccessToken,
  setDriveAccessToken,
} from './firebase';
import {
  AlarmTuneId,
  AmbientFocusSoundId,
  AppThemeId,
  CustomCalendarEvent,
  DARK_THEME_IDS,
  DEFAULT_DAILY_SCHEDULE,
  DailyLog,
  DailyScheduleBlock,
  DayTemplate,
  MockTestLog,
  STARTER_VAULT_FOLDERS,
  SYLLABUS_SUBJECT_META,
  SessionType,
  SpacedRevisionRecommendation,
  StudySession,
  StudyTask,
  Subject,
  SubjectColor,
  SyllabusSubjectId,
  SyllabusTopic,
  TaskPriority,
  VaultFile,
  VaultFolder,
  VaultPinRecord,
  WorkspaceTab,
  createSampleDataset,
  createStarterSyllabusTopics,
  getSpacedRevisionStatus,
  isScenicThemeId,
  isValidAlarmTuneId,
  isValidAmbientFocusSoundId,
  isValidAppThemeId,
  mergeSyllabusWithStarters,
  normalizeCustomCalendarEvents,
  normalizeDailyLog,
  normalizeDayTemplate,
  normalizeMockTestLog,
  normalizeStudySession,
  normalizeStudyTask,
  normalizeSubject,
  normalizeSyllabusTopic,
  normalizeVaultFile,
  normalizeVaultFolder,
  sanitizeDailyBlocks,
  sanitizePlainText,
  sanitizeQuickPins,
  sanitizeSafeHttpUrl,
  sanitizeSessionInput,
  sanitizeSubjectInput,
  sanitizeTargetExamDate,
  sanitizeTargetExamName,
  sanitizeTaskInput,
  sanitizeVaultFolderInput,
  toValidFirestoreId,
} from './types/timetable';
import {
  MAX_DATE_ISO,
  MIN_DATE_ISO,
  addDaysIso,
  evaluateSlotTimeWindow,
  formatCountdownHMS,
  formatTime12h,
  getSlotStartGuard,
  getTodayClampedIso,
  isFutureDateIso,
} from './utils/calendar2026_2027';
import {
  startAlarmLoop,
  startAmbientFocusLoop,
  startBreakEndLoop,
  stopAlarmLoop,
  stopAllStudyAudio,
  stopAmbientFocusLoop,
  updateAmbientFocusVolume,
} from './utils/alarmAudio';
import {
  clearActiveTimerNotification,
  notifyTimerCompleted,
  requestTimerNotificationPermission,
  stopTimerMediaSession,
  syncTimerMediaSession,
  updateActiveTimerNotification,
} from './utils/mediaSessionTimer';
import { removeVaultMaterialBinary } from './utils/vaultStorage';
import {
  DRIVE_BACKUP_FOLDER_NAME,
  DriveAuthExpiredError,
  DriveSyncStatus,
  downloadDriveBackupJson,
  ensureDriveBackupFolders,
  syncVaultBinariesWithDrive,
  uploadDriveBackupJson,
} from './utils/googleDriveBackup';
import {
  buildSealedBackupMetadata,
  loadEncryptedLocalJson,
  loadStoredVaultPinRecord,
  saveEncryptedLocalJson,
  saveStoredVaultPinRecord,
  verifyBackupMetadataIntegrity,
} from './utils/cryptoSecurity';
import { TopBar } from './components/TopBar';
import { Sidebar } from './components/Sidebar';
import { CleanHomeScreen } from './components/CleanHomeScreen';
import { GetAppModal } from './components/GetAppModal';
import { SettingsModal } from './components/SettingsModal';
import { StudyPartnerModal } from './components/StudyPartnerModal';
import { LandingDownloadPage } from './components/LandingDownloadPage';
import { DailyScheduleView } from './components/DailyScheduleView';
import { BatchSyllabusView } from './components/BatchSyllabusView';
import { StudyVaultView } from './components/StudyVaultView';
import { Calendar2026_2027View } from './components/Calendar2026_2027View';
import { MonthlyCalendarModal } from './components/MonthlyCalendarModal';
import { MockTestHistoryView } from './components/MockTestHistoryView';
import { WeeklyTimetable } from './components/WeeklyTimetable';
import { AssignmentsView } from './components/AssignmentsView';
import { SessionModal, SubjectModal, TaskModal } from './components/Modals';
import {
  AlarmAlertModal,
  BlockEditorModal,
  BreakFinishedModal,
  CopyScheduleModal,
} from './components/ScheduleModals';
import { ScenicBackdrop } from './components/ScenicBackdrop';
import { AwayCheckInModal, FocusLockOverlay } from './components/FocusModals';
import { OfflineIndicator } from './components/OfflineIndicator';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  EMPTY_SYNC_QUEUE_META,
  OfflineCloudCachePayload,
  OfflineSyncQueueMeta,
  commitFirestoreOfflineSafe,
  flushFirestorePendingWritesSafe,
  getDocCacheFirst,
  isAppOnline,
  loadEncryptedCloudCache,
  loadOfflineSyncQueueMeta,
  saveEncryptedCloudCache,
  saveOfflineSyncQueueMeta,
} from './utils/offlineSync';

const CADENCE_TIMER_STORAGE_KEY = 'cadence-active-timer-v2';
const CADENCE_GUEST_VAULT_KEY = 'cadence-guest-offline-vault-v1';
const CADENCE_GUEST_DIRTY_KEY = 'cadence-guest-dirty-v1';

interface GuestOfflineVaultPayload {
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
  ambientSound?: AmbientFocusSoundId;
  ambientEnabled?: boolean;
  targetExamName?: string;
  targetExamDate?: string;
}

function normalizeVaultPinValue(raw: unknown): VaultPinRecord | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  if (
    typeof o.saltHex === 'string' &&
    typeof o.hashHex === 'string' &&
    /^[0-9a-f]{16,128}$/i.test(o.saltHex) &&
    /^[0-9a-f]{64}$/i.test(o.hashHex)
  ) {
    return {
      saltHex: o.saltHex,
      hashHex: o.hashHex,
      updatedAt:
        typeof o.updatedAt === 'string' ? o.updatedAt.slice(0, 64) : new Date().toISOString(),
    };
  }
  return null;
}

function hydrateTimerSnapshotFromParsed(
  parsed: Partial<PersistedTimerState> | null,
): PersistedTimerState | null {
  if (!parsed || typeof parsed !== 'object') return null;
  const dateIso =
    typeof parsed.dateIso === 'string' && /^20[2-8][0-9]-[0-9]{2}-[0-9]{2}$/.test(parsed.dateIso)
      ? parsed.dateIso
      : getTodayClampedIso();

  // Never restore or auto-start a timer attached to a future date
  if (isFutureDateIso(dateIso)) {
    return {
      activeBlockId: null,
      dateIso: getTodayClampedIso(),
      scheduledStartMinutes: null,
      scheduledEndMinutes: null,
      timerTotalSeconds: 3600,
      timerSecondsLeft: 3600,
      timerEndTime: null,
      timerRunning: false,
      breakActive: false,
      breakSecondsLeft: 300,
      breakEndTime: null,
      awayHiddenAt: null,
    };
  }

  const schedStart =
    typeof parsed.scheduledStartMinutes === 'number'
      ? Math.max(0, Math.min(1440, Math.round(parsed.scheduledStartMinutes)))
      : null;
  const schedEnd =
    typeof parsed.scheduledEndMinutes === 'number'
      ? Math.max(0, Math.min(1440, Math.round(parsed.scheduledEndMinutes)))
      : null;

  const slotWindow =
    schedStart !== null && schedEnd !== null
      ? evaluateSlotTimeWindow(dateIso, schedStart, schedEnd, new Date())
      : null;

  // Never restore an upcoming-window timer, and never auto-resume a missed-window timer
  if (slotWindow?.status === 'upcoming') {
    return {
      activeBlockId: null,
      dateIso: getTodayClampedIso(),
      scheduledStartMinutes: null,
      scheduledEndMinutes: null,
      timerTotalSeconds: 3600,
      timerSecondsLeft: 3600,
      timerEndTime: null,
      timerRunning: false,
      breakActive: false,
      breakSecondsLeft: 300,
      breakEndTime: null,
      awayHiddenAt: null,
    };
  }

  const total =
    typeof parsed.timerTotalSeconds === 'number' && parsed.timerTotalSeconds > 0
      ? Math.round(parsed.timerTotalSeconds)
      : 3600;
  let left =
    typeof parsed.timerSecondsLeft === 'number' && parsed.timerSecondsLeft >= 0
      ? Math.round(parsed.timerSecondsLeft)
      : total;
  const running = Boolean(
    parsed.timerRunning &&
      parsed.activeBlockId &&
      (!slotWindow || slotWindow.status === 'active'),
  );
  const endTime =
    running && typeof parsed.timerEndTime === 'number' ? parsed.timerEndTime : null;
  if (running && endTime) {
    left = Math.max(0, Math.ceil((endTime - Date.now()) / 1000));
  }

  const breakActive = Boolean(
    parsed.breakActive && (!slotWindow || slotWindow.status === 'active'),
  );
  let breakLeft =
    typeof parsed.breakSecondsLeft === 'number' && parsed.breakSecondsLeft >= 0
      ? Math.round(parsed.breakSecondsLeft)
      : 300;
  const breakEndTime =
    breakActive && typeof parsed.breakEndTime === 'number' ? parsed.breakEndTime : null;
  if (breakActive && breakEndTime) {
    breakLeft = Math.max(0, Math.ceil((breakEndTime - Date.now()) / 1000));
  }

  return {
    activeBlockId: typeof parsed.activeBlockId === 'string' ? parsed.activeBlockId : null,
    dateIso,
    scheduledStartMinutes: schedStart,
    scheduledEndMinutes: schedEnd,
    timerTotalSeconds: total,
    timerSecondsLeft: left,
    timerEndTime: left > 0 ? endTime : null,
    timerRunning: running && left > 0,
    breakActive: breakActive && breakLeft > 0,
    breakSecondsLeft: breakLeft,
    breakEndTime: breakLeft > 0 ? breakEndTime : null,
    awayHiddenAt:
      typeof parsed.awayHiddenAt === 'number' ? parsed.awayHiddenAt : null,
  };
}

interface PersistedTimerState {
  activeBlockId: string | null;
  dateIso: string;
  scheduledStartMinutes?: number | null;
  scheduledEndMinutes?: number | null;
  timerTotalSeconds: number;
  timerSecondsLeft: number;
  timerEndTime: number | null;
  timerRunning: boolean;
  breakActive: boolean;
  breakSecondsLeft: number;
  breakEndTime: number | null;
  awayHiddenAt: number | null;
}

function loadInitialTimerState(): PersistedTimerState | null {
  try {
    const raw = localStorage.getItem(CADENCE_TIMER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedTimerState> & { alg?: string };
    if (!parsed || typeof parsed !== 'object' || parsed.alg === 'AES-GCM') return null;
    return hydrateTimerSnapshotFromParsed(parsed);
  } catch {
    return null;
  }
}

function computeStudyStreak(dailyLogs: Record<string, DailyLog>): number {
  const todayIso = getTodayClampedIso();
  const yesterdayIso = addDaysIso(todayIso, -1);

  let cursor: string | null = null;
  if ((dailyLogs[todayIso]?.scorePercent ?? 0) >= 70) {
    cursor = todayIso;
  } else if (
    yesterdayIso >= MIN_DATE_ISO &&
    (dailyLogs[yesterdayIso]?.scorePercent ?? 0) >= 70
  ) {
    cursor = yesterdayIso;
  }

  if (!cursor) return 0;

  let streak = 0;
  while (cursor >= MIN_DATE_ISO && (dailyLogs[cursor]?.scorePercent ?? 0) >= 70) {
    streak += 1;
    const prev = addDaysIso(cursor, -1);
    if (prev === cursor) break;
    cursor = prev;
  }
  return streak;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [fatalError, setFatalError] = useState<Error | null>(null);
  const [authBannerError, setAuthBannerError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Navigation & Selected Date (Lifetime Dynamic Indian Calendar: 2020-2085+)
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const page = params.get('page') || params.get('view');
      const hash = window.location.hash.replace('#', '').toLowerCase();
      if (page === 'download' || page === 'landing' || hash === 'download' || hash === 'landing') {
        return 'download';
      }
    } catch {
      // ignore
    }
    return 'daily';
  });
  const [routineExpanded, setRoutineExpanded] = useState<boolean>(
    () => activeTab === 'download',
  );
  const [getAppModalOpen, setGetAppModalOpen] = useState<boolean>(false);
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayClampedIso());

  // Motivating Themes + 3D Depth + Multi-Tune Alarm & Mind-Fresh Focus Sound Settings
  const [appTheme, setAppTheme] = useState<AppThemeId>(() => {
    try {
      const saved = localStorage.getItem('cadence-app-theme');
      if (isValidAppThemeId(saved)) {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'minimal-light';
  });
  const [enable3DDepth, setEnable3DDepth] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('cadence-enable-3d-depth');
      if (saved !== null) return saved === 'true';
    } catch {
      // ignore
    }
    return false;
  });
  const [keepScreenAwake, setKeepScreenAwake] = useState<boolean>(() => {
    try {
      return localStorage.getItem('cadence-keep-screen-awake') === 'true';
    } catch {
      // ignore
    }
    return false;
  });
  const [alarmTune, setAlarmTune] = useState<AlarmTuneId>(() => {
    try {
      const saved = localStorage.getItem('cadence-alarm-tune');
      if (isValidAlarmTuneId(saved)) return saved;
    } catch {
      // ignore
    }
    return 'morning-breeze';
  });
  const [breakAlarmTune, setBreakAlarmTune] = useState<AlarmTuneId>(() => {
    try {
      const saved = localStorage.getItem('cadence-break-alarm-tune');
      if (isValidAlarmTuneId(saved)) return saved;
    } catch {
      // ignore
    }
    return 'temple-bell';
  });
  const [alarmVolume, setAlarmVolume] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('cadence-alarm-volume');
      if (saved !== null) {
        const parsed = Number(saved);
        if (Number.isFinite(parsed)) {
          return Math.max(0, Math.min(100, Math.round(parsed)));
        }
      }
    } catch {
      // ignore
    }
    return 80;
  });
  const [ambientSound, setAmbientSound] = useState<AmbientFocusSoundId>(() => {
    try {
      const saved = localStorage.getItem('cadence-ambient-sound');
      if (isValidAmbientFocusSoundId(saved)) return saved;
    } catch {
      // ignore
    }
    return 'none';
  });
  const [ambientEnabled, setAmbientEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('cadence-ambient-enabled') === 'true';
    } catch {
      // ignore
    }
    return false;
  });
  const [targetExamName, setTargetExamName] = useState<string>(() => {
    try {
      return sanitizeTargetExamName(localStorage.getItem('cadence-target-exam-name') ?? '');
    } catch {
      return '';
    }
  });
  const [targetExamDate, setTargetExamDate] = useState<string>(() => {
    try {
      return sanitizeTargetExamDate(localStorage.getItem('cadence-target-exam-date') ?? '');
    } catch {
      return '';
    }
  });
  const [notifTimerEnabled, setNotifTimerEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('cadence-notif-timer-enabled') === 'true';
    } catch {
      return false;
    }
  });
  const preMuteVolumeRef = useRef<number>(80);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [settingsSection, setSettingsSection] = useState<'themes' | 'alarms' | 'backup'>('themes');
  const [monthlyCalendarOpen, setMonthlyCalendarOpen] = useState(false);
  const [studyPartnerModalOpen, setStudyPartnerModalOpen] = useState(false);
  const [hasSettingsDoc, setHasSettingsDoc] = useState(false);

  // Quick Revision Pin-Board (up to 5 items)
  const [cloudQuickPins, setCloudQuickPins] = useState<string[]>([]);
  const [previewQuickPins, setPreviewQuickPins] = useState<string[]>([]);

  // Custom Lifetime Calendar Exams & Holidays + SHA-256 Study Vault PIN
  const [cloudCustomEvents, setCloudCustomEvents] = useState<CustomCalendarEvent[]>([]);
  const [previewCustomEvents, setPreviewCustomEvents] = useState<CustomCalendarEvent[]>([]);
  const [cloudVaultPin, setCloudVaultPin] = useState<VaultPinRecord | null>(null);
  const [previewVaultPin, setPreviewVaultPin] = useState<VaultPinRecord | null>(() =>
    loadStoredVaultPinRecord(),
  );

  // Cloud Schedules, Logs & Mock Tests
  const [cloudDayTemplates, setCloudDayTemplates] = useState<Record<string, DayTemplate>>({});
  const [cloudDailyLogs, setCloudDailyLogs] = useState<Record<string, DailyLog>>({});
  const [cloudMockTests, setCloudMockTests] = useState<Record<string, MockTestLog>>({});

  // Local Guest / Preview Schedules, Logs & Mock Tests (persisted in AES-GCM encrypted storage)
  const [previewDayTemplates, setPreviewDayTemplates] = useState<Record<string, DayTemplate>>({});
  const [previewDailyLogs, setPreviewDailyLogs] = useState<Record<string, DailyLog>>({});
  const [previewMockTests, setPreviewMockTests] = useState<Record<string, MockTestLog>>({});

  // Cloud & Preview Weekly Grid + Assignments
  const [cloudSubjects, setCloudSubjects] = useState<Subject[]>([]);
  const [cloudSessions, setCloudSessions] = useState<StudySession[]>([]);
  const [cloudTasks, setCloudTasks] = useState<StudyTask[]>([]);

  const initialPreview = useMemo(() => createSampleDataset('preview'), []);
  const [previewSubjects, setPreviewSubjects] = useState<Subject[]>(initialPreview.subjects);
  const [previewSessions, setPreviewSessions] = useState<StudySession[]>(initialPreview.sessions);
  const [previewTasks, setPreviewTasks] = useState<StudyTask[]>(initialPreview.tasks);

  // Study Vault (Teacher Folders & Materials)
  const [cloudVaultFolders, setCloudVaultFolders] = useState<VaultFolder[]>([]);
  const [cloudVaultFiles, setCloudVaultFiles] = useState<VaultFile[]>([]);
  const [previewVaultFolders, setPreviewVaultFolders] = useState<VaultFolder[]>(() =>
    STARTER_VAULT_FOLDERS.map((f) => ({ ...f, ownerId: 'preview' })),
  );
  const [previewVaultFiles, setPreviewVaultFiles] = useState<VaultFile[]>([]);

  // Paid Batch Syllabus & Revision Progress (3-7-21 Spaced Revision)
  const [cloudSyllabusProgress, setCloudSyllabusProgress] = useState<SyllabusTopic[]>([]);
  const [previewSyllabusProgress, setPreviewSyllabusProgress] = useState<SyllabusTopic[]>(() =>
    createStarterSyllabusTopics('preview'),
  );

  const [isSeeding, setIsSeeding] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [driveSyncStatus, setDriveSyncStatus] = useState<DriveSyncStatus>('idle');
  const [driveLastSyncedAt, setDriveLastSyncedAt] = useState<string | null>(null);
  const isOnline = useOnlineStatus();
  const [offlineSyncMeta, setOfflineSyncMeta] = useState<OfflineSyncQueueMeta>(EMPTY_SYNC_QUEUE_META);
  const offlineSyncMetaRef = useRef<OfflineSyncQueueMeta>(EMPTY_SYNC_QUEUE_META);
  offlineSyncMetaRef.current = offlineSyncMeta;
  const [isFlushingOfflineQueue, setIsFlushingOfflineQueue] = useState(false);
  const cloudCacheHydratedUidRef = useRef<string | null>(null);

  // Modals for Daily Blocks & Copy
  const [blockModalState, setBlockModalState] = useState<{
    open: boolean;
    editing: DailyScheduleBlock | null;
  }>({ open: false, editing: null });
  const [copyModalOpen, setCopyModalOpen] = useState(false);

  // Modals for Weekly Grid & Assignments
  const [sessionModalState, setSessionModalState] = useState<{
    open: boolean;
    editing: StudySession | null;
    defaultDay: number;
    defaultStartMinutes: number;
  }>({ open: false, editing: null, defaultDay: 0, defaultStartMinutes: 540 });
  const [subjectModalState, setSubjectModalState] = useState<{
    open: boolean;
    editing: Subject | null;
  }>({ open: false, editing: null });
  const [taskModalState, setTaskModalState] = useState<{
    open: boolean;
    editing: StudyTask | null;
  }>({ open: false, editing: null });

  // Live Subject Countdown Timer (Timestamp-backed for background accuracy), Class Mode & Focus Lock
  const initialTimer = useMemo(() => loadInitialTimerState(), []);
  const [activeBlockId, setActiveBlockId] = useState<string | null>(
    initialTimer?.activeBlockId ?? null,
  );
  const [activeTimerDateIso, setActiveTimerDateIso] = useState<string>(
    () => initialTimer?.dateIso ?? getTodayClampedIso(),
  );
  const [activeTimerScheduledRange, setActiveTimerScheduledRange] = useState<{
    startMinutes: number;
    endMinutes: number;
  } | null>(() =>
    typeof initialTimer?.scheduledStartMinutes === 'number' &&
    typeof initialTimer?.scheduledEndMinutes === 'number'
      ? {
          startMinutes: initialTimer.scheduledStartMinutes,
          endMinutes: initialTimer.scheduledEndMinutes,
        }
      : null,
  );
  const [timerTotalSeconds, setTimerTotalSeconds] = useState<number>(
    initialTimer?.timerTotalSeconds ?? 3600,
  );
  const [timerSecondsLeft, setTimerSecondsLeft] = useState<number>(
    initialTimer?.timerSecondsLeft ?? 3600,
  );
  const [timerRunning, setTimerRunning] = useState<boolean>(
    initialTimer?.timerRunning ?? false,
  );

  const [breakActive, setBreakActive] = useState<boolean>(
    initialTimer?.breakActive ?? false,
  );
  const [breakSecondsLeft, setBreakSecondsLeft] = useState<number>(
    initialTimer?.breakSecondsLeft ?? 300,
  );
  const [breakFinishedAlert, setBreakFinishedAlert] = useState<{
    open: boolean;
    subjectName: string;
  } | null>(null);

  const [alarmAlert, setAlarmAlert] = useState<{
    open: boolean;
    subjectName: string;
    durationMinutes: number;
    scorePercent: number;
  } | null>(null);

  // Away Study Check-In Modal state (>10s background return)
  const [awayCheckInState, setAwayCheckInState] = useState<{
    open: boolean;
    subjectName: string;
    awayMs: number;
  } | null>(null);

  // Class Mode state (auto-pauses self-study timer while attending class/notes)
  const [classMode, setClassMode] = useState<{
    active: boolean;
    startedAtMs: number;
    pausedSelfStudy: boolean;
    label: string;
  } | null>(null);
  const [classElapsedSeconds, setClassElapsedSeconds] = useState<number>(0);

  // Strict Focus Lock Mode
  const [strictFocusEnabled, setStrictFocusEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('cadence-strict-focus-lock') === 'true';
    } catch {
      return false;
    }
  });
  const [focusOverlayActive, setFocusOverlayActive] = useState<boolean>(false);

  const timerEndTimeRef = useRef<number | null>(initialTimer?.timerEndTime ?? null);
  const breakEndTimeRef = useRef<number | null>(initialTimer?.breakEndTime ?? null);
  const awayHiddenAtRef = useRef<number | null>(initialTimer?.awayHiddenAt ?? null);
  const awayModalShownForSwitchRef = useRef<boolean>(false);
  const exitingFullscreenExpectedRef = useRef<boolean>(false);
  const pendingFinishedOnLoadRef = useRef<{ blockId: string; dateIso: string } | null>(
    initialTimer &&
      initialTimer.activeBlockId &&
      !isFutureDateIso(initialTimer.dateIso) &&
      initialTimer.timerSecondsLeft === 0 &&
      initialTimer.timerEndTime === null
      ? { blockId: initialTimer.activeBlockId, dateIso: initialTimer.dateIso }
      : null,
  );

  if (fatalError) {
    throw fatalError;
  }

  const toastTimeoutRef = useRef<number | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimeoutRef.current !== null) {
      window.clearTimeout(toastTimeoutRef.current);
    }
    toastTimeoutRef.current = window.setTimeout(() => {
      toastTimeoutRef.current = null;
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3500);
  };

  // Apply active theme, scenic glassmorphism mode & 3D tactile depth to <html>
  useEffect(() => {
    const scenicActive = isScenicThemeId(appTheme);
    const effective3D = enable3DDepth || appTheme === '3d-tactile-glass' || scenicActive;
    document.documentElement.setAttribute('data-theme', appTheme);
    document.documentElement.setAttribute('data-depth', effective3D ? '3d' : 'flat');
    document.documentElement.setAttribute('data-scenic', scenicActive ? 'true' : 'false');
    document.documentElement.classList.toggle('dark', DARK_THEME_IDS.includes(appTheme));
    try {
      localStorage.setItem('cadence-app-theme', appTheme);
      localStorage.setItem('cadence-enable-3d-depth', String(enable3DDepth));
      localStorage.setItem('cadence-keep-screen-awake', String(keepScreenAwake));
      localStorage.setItem('cadence-alarm-tune', alarmTune);
      localStorage.setItem('cadence-break-alarm-tune', breakAlarmTune);
      localStorage.setItem('cadence-alarm-volume', String(alarmVolume));
      localStorage.setItem('cadence-ambient-sound', ambientSound);
      localStorage.setItem('cadence-ambient-enabled', String(ambientEnabled));
      localStorage.setItem('cadence-target-exam-name', targetExamName);
      localStorage.setItem('cadence-target-exam-date', targetExamDate);
      localStorage.setItem('cadence-notif-timer-enabled', String(notifTimerEnabled));
    } catch {
      // ignore
    }
  }, [
    appTheme,
    enable3DDepth,
    keepScreenAwake,
    alarmTune,
    breakAlarmTune,
    alarmVolume,
    ambientSound,
    ambientEnabled,
    targetExamName,
    targetExamDate,
    notifTimerEnabled,
  ]);

  useEffect(() => {
    try {
      localStorage.setItem('cadence-strict-focus-lock', String(strictFocusEnabled));
    } catch {
      // ignore
    }
  }, [strictFocusEnabled]);

  const guestVaultHydratedRef = useRef<boolean>(false);
  const guestSyncHandledUidRef = useRef<string | null>(null);

  const markGuestDirty = () => {
    try {
      localStorage.setItem(CADENCE_GUEST_DIRTY_KEY, 'true');
    } catch {
      // ignore
    }
  };

  const recordOfflineQueuedChange = (kind: 'firestore' | 'drive' | 'both' = 'both') => {
    const activeUid = userRef.current?.uid;
    if (!activeUid) return;
    const prev = offlineSyncMetaRef.current;
    const next: OfflineSyncQueueMeta = {
      pendingCount: prev.pendingCount + 1,
      pendingFirestoreSync:
        prev.pendingFirestoreSync || kind === 'firestore' || kind === 'both',
      pendingDriveSync: prev.pendingDriveSync || kind === 'drive' || kind === 'both',
      lastQueuedAt: new Date().toISOString(),
      lastSyncedAt: prev.lastSyncedAt,
    };
    offlineSyncMetaRef.current = next;
    setOfflineSyncMeta(next);
    void saveOfflineSyncQueueMeta(activeUid, next);
  };

  // Hydrate AES-GCM encrypted timer snapshot + Guest Offline Vault on mount
  useEffect(() => {
    let cancelled = false;
    const hydrateEncryptedLocalState = async () => {
      try {
        const encTimer = await loadEncryptedLocalJson<Partial<PersistedTimerState>>(
          CADENCE_TIMER_STORAGE_KEY,
        );
        const restoredTimer = hydrateTimerSnapshotFromParsed(encTimer);
        if (
          !cancelled &&
          restoredTimer &&
          restoredTimer.activeBlockId &&
          !isFutureDateIso(restoredTimer.dateIso) &&
          !timerRunningRef.current &&
          !activeBlockIdRef.current
        ) {
          setActiveBlockId(restoredTimer.activeBlockId);
          setActiveTimerDateIso(restoredTimer.dateIso);
          activeTimerDateIsoRef.current = restoredTimer.dateIso;
          setActiveTimerScheduledRange(
            typeof restoredTimer.scheduledStartMinutes === 'number' &&
              typeof restoredTimer.scheduledEndMinutes === 'number'
              ? {
                  startMinutes: restoredTimer.scheduledStartMinutes,
                  endMinutes: restoredTimer.scheduledEndMinutes,
                }
              : null,
          );
          setTimerTotalSeconds(restoredTimer.timerTotalSeconds);
          setTimerSecondsLeft(restoredTimer.timerSecondsLeft);
          timerEndTimeRef.current = restoredTimer.timerEndTime;
          setTimerRunning(restoredTimer.timerRunning);
          setBreakActive(restoredTimer.breakActive);
          setBreakSecondsLeft(restoredTimer.breakSecondsLeft);
          breakEndTimeRef.current = restoredTimer.breakEndTime;
          awayHiddenAtRef.current = restoredTimer.awayHiddenAt;
          if (
            restoredTimer.activeBlockId &&
            restoredTimer.timerSecondsLeft === 0 &&
            restoredTimer.timerEndTime === null
          ) {
            pendingFinishedOnLoadRef.current = {
              blockId: restoredTimer.activeBlockId,
              dateIso: restoredTimer.dateIso,
            };
          }
        }
      } catch {
        // ignore
      }

      try {
        const guest = await loadEncryptedLocalJson<Partial<GuestOfflineVaultPayload>>(
          CADENCE_GUEST_VAULT_KEY,
        );
        const legacyFolders = await loadEncryptedLocalJson<unknown[]>(
          'cadence-preview-vault-folders',
        );
        const legacyFiles = await loadEncryptedLocalJson<unknown[]>(
          'cadence-preview-vault-files',
        );

        if (!cancelled && guest && typeof guest === 'object') {
          if (Array.isArray(guest.quickPins)) {
            setPreviewQuickPins(sanitizeQuickPins(guest.quickPins));
          }
          if (Array.isArray(guest.customEvents)) {
            setPreviewCustomEvents(normalizeCustomCalendarEvents(guest.customEvents));
          }
          const guestPin = normalizeVaultPinValue(guest.vaultPin);
          if (guestPin) {
            setPreviewVaultPin(guestPin);
            saveStoredVaultPinRecord(guestPin);
          }
          if (guest.dayTemplates && typeof guest.dayTemplates === 'object') {
            const tplMap: Record<string, DayTemplate> = {};
            for (const [k, v] of Object.entries(guest.dayTemplates)) {
              const norm = normalizeDayTemplate(k, v, 'preview', k);
              if (norm) tplMap[norm.dateKey] = norm;
            }
            if (Object.keys(tplMap).length > 0) setPreviewDayTemplates(tplMap);
          }
          if (guest.dailyLogs && typeof guest.dailyLogs === 'object') {
            const logMap: Record<string, DailyLog> = {};
            for (const [k, v] of Object.entries(guest.dailyLogs)) {
              const norm = normalizeDailyLog(k, v, 'preview', k);
              if (norm) logMap[norm.date] = norm;
            }
            if (Object.keys(logMap).length > 0) setPreviewDailyLogs(logMap);
          }
          if (guest.mockTests && typeof guest.mockTests === 'object') {
            const mockMap: Record<string, MockTestLog> = {};
            for (const [k, v] of Object.entries(guest.mockTests)) {
              const norm = normalizeMockTestLog(k, v, 'preview', k);
              if (norm) mockMap[norm.date] = norm;
            }
            if (Object.keys(mockMap).length > 0) setPreviewMockTests(mockMap);
          }
          if (Array.isArray(guest.subjects) && guest.subjects.length > 0) {
            const list = guest.subjects
              .map((s, i) => normalizeSubject(`sub_${i}`, s, 'preview'))
              .filter((x): x is Subject => x !== null);
            if (list.length > 0) setPreviewSubjects(list);
          }
          if (Array.isArray(guest.sessions) && guest.sessions.length > 0) {
            const list = guest.sessions
              .map((s, i) => normalizeStudySession(`sess_${i}`, s, 'preview'))
              .filter((x): x is StudySession => x !== null);
            if (list.length > 0) setPreviewSessions(list);
          }
          if (Array.isArray(guest.tasks) && guest.tasks.length > 0) {
            const list = guest.tasks
              .map((t, i) => normalizeStudyTask(`task_${i}`, t, 'preview'))
              .filter((x): x is StudyTask => x !== null);
            if (list.length > 0) setPreviewTasks(list);
          }
          if (Array.isArray(guest.vaultFolders) && guest.vaultFolders.length > 0) {
            const list = guest.vaultFolders
              .map((f, i) => normalizeVaultFolder(`folder_${i}`, f, 'preview'))
              .filter((x): x is VaultFolder => x !== null);
            if (list.length > 0) setPreviewVaultFolders(list);
          }
          if (Array.isArray(guest.vaultFiles)) {
            const list = guest.vaultFiles
              .map((f, i) => normalizeVaultFile(`vfile_${i}`, f, 'preview'))
              .filter((x): x is VaultFile => x !== null);
            setPreviewVaultFiles(list);
          }
          if (Array.isArray(guest.syllabusProgress)) {
            const list = guest.syllabusProgress
              .map((t, i) => normalizeSyllabusTopic(`syl_${i}`, t, 'preview'))
              .filter((x): x is SyllabusTopic => x !== null);
            setPreviewSyllabusProgress(mergeSyllabusWithStarters(list, 'preview'));
          }
          if (isValidAmbientFocusSoundId(guest.ambientSound)) {
            setAmbientSound(guest.ambientSound);
          }
          if (typeof guest.ambientEnabled === 'boolean') {
            setAmbientEnabled(guest.ambientEnabled);
          }
          if (typeof guest.targetExamName === 'string') {
            setTargetExamName(sanitizeTargetExamName(guest.targetExamName));
          }
          if (typeof guest.targetExamDate === 'string') {
            setTargetExamDate(sanitizeTargetExamDate(guest.targetExamDate));
          }
        } else if (!cancelled) {
          if (Array.isArray(legacyFolders) && legacyFolders.length > 0) {
            const list = legacyFolders
              .map((f, i) => normalizeVaultFolder(`folder_${i}`, f, 'preview'))
              .filter((x): x is VaultFolder => x !== null);
            if (list.length > 0) setPreviewVaultFolders(list);
          }
          if (Array.isArray(legacyFiles) && legacyFiles.length > 0) {
            const list = legacyFiles
              .map((f, i) => normalizeVaultFile(`vfile_${i}`, f, 'preview'))
              .filter((x): x is VaultFile => x !== null);
            setPreviewVaultFiles(list);
          }
        }
      } catch {
        // ignore storage errors
      } finally {
        if (!cancelled) {
          guestVaultHydratedRef.current = true;
        }
      }
    };
    void hydrateEncryptedLocalState();
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist preview / Guest Offline Vault locally using AES-GCM encryption
  useEffect(() => {
    if (!guestVaultHydratedRef.current || user) return;
    const guestBundle: GuestOfflineVaultPayload = {
      schemaVersion: 3,
      updatedAt: new Date().toISOString(),
      quickPins: previewQuickPins,
      customEvents: previewCustomEvents,
      vaultPin: previewVaultPin,
      dayTemplates: previewDayTemplates,
      dailyLogs: previewDailyLogs,
      mockTests: previewMockTests,
      subjects: previewSubjects,
      sessions: previewSessions,
      tasks: previewTasks,
      vaultFolders: previewVaultFolders,
      vaultFiles: previewVaultFiles,
      syllabusProgress: previewSyllabusProgress,
      ambientSound,
      ambientEnabled,
      targetExamName,
      targetExamDate,
    };
    const timer = window.setTimeout(() => {
      void saveEncryptedLocalJson(CADENCE_GUEST_VAULT_KEY, guestBundle);
      void saveEncryptedLocalJson('cadence-preview-vault-folders', previewVaultFolders);
      void saveEncryptedLocalJson('cadence-preview-vault-files', previewVaultFiles);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [
    user,
    previewQuickPins,
    previewCustomEvents,
    previewVaultPin,
    previewDayTemplates,
    previewDailyLogs,
    previewMockTests,
    previewSubjects,
    previewSessions,
    previewTasks,
    previewVaultFolders,
    previewVaultFiles,
    previewSyllabusProgress,
    ambientSound,
    ambientEnabled,
    targetExamName,
    targetExamDate,
  ]);

  // Stop all alarm & ambient focus audio cleanly if app unmounts
  useEffect(() => {
    return () => stopAllStudyAudio();
  }, []);

  // Mind-Fresh Ambient Focus Sound Continuous Loop Manager (100% Offline Web Audio)
  useEffect(() => {
    if (ambientEnabled && ambientSound !== 'none' && !breakActive) {
      startAmbientFocusLoop(ambientSound, alarmVolume);
    } else {
      stopAmbientFocusLoop();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ambientEnabled, ambientSound, breakActive]);

  useEffect(() => {
    if (ambientEnabled && ambientSound !== 'none' && !breakActive) {
      updateAmbientFocusVolume(alarmVolume);
    }
  }, [alarmVolume, ambientEnabled, ambientSound, breakActive]);

  const dayTemplates = user ? cloudDayTemplates : previewDayTemplates;
  const dailyLogs = user ? cloudDailyLogs : previewDailyLogs;
  const mockTests = user ? cloudMockTests : previewMockTests;
  const quickPins = user ? cloudQuickPins : previewQuickPins;
  const customEvents = user ? cloudCustomEvents : previewCustomEvents;
  const vaultPinRecord = user ? cloudVaultPin : previewVaultPin;
  const subjects = user ? cloudSubjects : previewSubjects;
  const sessions = user ? cloudSessions : previewSessions;
  const tasks = user ? cloudTasks : previewTasks;
  const vaultFolders = user ? cloudVaultFolders : previewVaultFolders;
  const vaultFiles = user ? cloudVaultFiles : previewVaultFiles;

  const syllabusTopics = useMemo(
    () =>
      mergeSyllabusWithStarters(
        user ? cloudSyllabusProgress : previewSyllabusProgress,
        user?.uid ?? 'preview',
      ),
    [user, cloudSyllabusProgress, previewSyllabusProgress],
  );
  const todayIsoForRevision = useMemo(() => getTodayClampedIso(), []);
  const suggestedRevisions: SpacedRevisionRecommendation[] = useMemo(
    () =>
      syllabusTopics
        .map((t) => getSpacedRevisionStatus(t, todayIsoForRevision))
        .filter((r): r is SpacedRevisionRecommendation => Boolean(r && r.isDue))
        .sort((a, b) => b.urgencyScore - a.urgencyScore),
    [syllabusTopics, todayIsoForRevision],
  );

  const isCustomDateSchedule = Boolean(dayTemplates[selectedDate]);
  const activeBlocks: DailyScheduleBlock[] = useMemo(() => {
    const custom = dayTemplates[selectedDate]?.blocks;
    if (custom) return custom;
    const userDefault = dayTemplates['default']?.blocks;
    if (userDefault) return userDefault;
    return DEFAULT_DAILY_SCHEDULE;
  }, [dayTemplates, selectedDate]);

  // Blocks belonging specifically to the timer's owning date (strictly isolated from other dates)
  const activeTimerBlocks: DailyScheduleBlock[] = useMemo(() => {
    const custom = dayTemplates[activeTimerDateIso]?.blocks;
    if (custom) return custom;
    const userDefault = dayTemplates['default']?.blocks;
    if (userDefault) return userDefault;
    return DEFAULT_DAILY_SCHEDULE;
  }, [dayTemplates, activeTimerDateIso]);

  const currentDailyLog = dailyLogs[selectedDate];
  const currentMockTest = mockTests[selectedDate];
  const studyStreak = useMemo(() => computeStudyStreak(dailyLogs), [dailyLogs]);

  // Refs for fresh closures in interval / visibility callbacks
  const activeBlockIdRef = useRef(activeBlockId);
  activeBlockIdRef.current = activeBlockId;
  const activeTimerDateIsoRef = useRef(activeTimerDateIso);
  activeTimerDateIsoRef.current = activeTimerDateIso;
  const activeTimerScheduledRangeRef = useRef(activeTimerScheduledRange);
  activeTimerScheduledRangeRef.current = activeTimerScheduledRange;
  const activeTimerBlocksRef = useRef(activeTimerBlocks);
  activeTimerBlocksRef.current = activeTimerBlocks;
  const selectedDateRef = useRef(selectedDate);
  selectedDateRef.current = selectedDate;
  const activeBlocksRef = useRef(activeBlocks);
  activeBlocksRef.current = activeBlocks;
  const appThemeRef = useRef(appTheme);
  appThemeRef.current = appTheme;
  const quickPinsRef = useRef(quickPins);
  quickPinsRef.current = quickPins;
  const customEventsRef = useRef(customEvents);
  customEventsRef.current = customEvents;
  const vaultPinRecordRef = useRef(vaultPinRecord);
  vaultPinRecordRef.current = vaultPinRecord;
  const enable3DDepthRef = useRef(enable3DDepth);
  enable3DDepthRef.current = enable3DDepth;
  const keepScreenAwakeRef = useRef(keepScreenAwake);
  keepScreenAwakeRef.current = keepScreenAwake;
  const wakeLockSentinelRef = useRef<WakeLockSentinel | null>(null);
  const alarmTuneRef = useRef(alarmTune);
  alarmTuneRef.current = alarmTune;
  const breakAlarmTuneRef = useRef(breakAlarmTune);
  breakAlarmTuneRef.current = breakAlarmTune;
  const alarmVolumeRef = useRef(alarmVolume);
  alarmVolumeRef.current = alarmVolume;
  const ambientSoundRef = useRef(ambientSound);
  ambientSoundRef.current = ambientSound;
  const ambientEnabledRef = useRef(ambientEnabled);
  ambientEnabledRef.current = ambientEnabled;
  const targetExamNameRef = useRef(targetExamName);
  targetExamNameRef.current = targetExamName;
  const targetExamDateRef = useRef(targetExamDate);
  targetExamDateRef.current = targetExamDate;
  const notifTimerEnabledRef = useRef(notifTimerEnabled);
  notifTimerEnabledRef.current = notifTimerEnabled;
  const syllabusProgressRef = useRef(syllabusTopics);
  syllabusProgressRef.current = syllabusTopics;
  const cloudSyllabusProgressRef = useRef(cloudSyllabusProgress);
  cloudSyllabusProgressRef.current = cloudSyllabusProgress;
  const timerRunningRef = useRef(timerRunning);
  timerRunningRef.current = timerRunning;
  const timerSecondsLeftRef = useRef(timerSecondsLeft);
  timerSecondsLeftRef.current = timerSecondsLeft;
  const timerTotalSecondsRef = useRef(timerTotalSeconds);
  timerTotalSecondsRef.current = timerTotalSeconds;
  const breakActiveRef = useRef(breakActive);
  breakActiveRef.current = breakActive;
  const breakSecondsLeftRef = useRef(breakSecondsLeft);
  breakSecondsLeftRef.current = breakSecondsLeft;
  const classModeRef = useRef(classMode);
  classModeRef.current = classMode;
  const strictFocusEnabledRef = useRef(strictFocusEnabled);
  strictFocusEnabledRef.current = strictFocusEnabled;
  const focusOverlayActiveRef = useRef(focusOverlayActive);
  focusOverlayActiveRef.current = focusOverlayActive;

  const saveTimerSnapshot = (
    overrides?: Partial<PersistedTimerState>,
    options?: { syncCloud?: boolean },
  ) => {
    const rawDate = overrides?.dateIso ?? activeTimerDateIsoRef.current;
    const safeDateIso = /^20[2-8][0-9]-[0-9]{2}-[0-9]{2}$/.test(rawDate)
      ? rawDate
      : getTodayClampedIso();
    const resolvedRange = activeTimerScheduledRangeRef.current;
    const payload: PersistedTimerState = {
      activeBlockId:
        overrides?.activeBlockId !== undefined
          ? overrides.activeBlockId
          : activeBlockIdRef.current,
      dateIso: safeDateIso,
      scheduledStartMinutes:
        overrides?.scheduledStartMinutes !== undefined
          ? overrides.scheduledStartMinutes
          : resolvedRange?.startMinutes ?? null,
      scheduledEndMinutes:
        overrides?.scheduledEndMinutes !== undefined
          ? overrides.scheduledEndMinutes
          : resolvedRange?.endMinutes ?? null,
      timerTotalSeconds: Math.max(
        0,
        Math.min(86400, Math.round(overrides?.timerTotalSeconds ?? timerTotalSecondsRef.current)),
      ),
      timerSecondsLeft: Math.max(
        0,
        Math.min(86400, Math.round(overrides?.timerSecondsLeft ?? timerSecondsLeftRef.current)),
      ),
      timerEndTime:
        overrides?.timerEndTime !== undefined
          ? overrides.timerEndTime !== null
            ? Math.max(0, Math.round(overrides.timerEndTime))
            : null
          : timerEndTimeRef.current !== null
            ? Math.max(0, Math.round(timerEndTimeRef.current))
            : null,
      timerRunning: overrides?.timerRunning ?? timerRunningRef.current,
      breakActive: overrides?.breakActive ?? breakActiveRef.current,
      breakSecondsLeft: Math.max(
        0,
        Math.min(86400, Math.round(overrides?.breakSecondsLeft ?? breakSecondsLeftRef.current)),
      ),
      breakEndTime:
        overrides?.breakEndTime !== undefined
          ? overrides.breakEndTime !== null
            ? Math.max(0, Math.round(overrides.breakEndTime))
            : null
          : breakEndTimeRef.current !== null
            ? Math.max(0, Math.round(breakEndTimeRef.current))
            : null,
      awayHiddenAt:
        overrides?.awayHiddenAt !== undefined
          ? overrides.awayHiddenAt
          : awayHiddenAtRef.current,
    };

    void saveEncryptedLocalJson(CADENCE_TIMER_STORAGE_KEY, payload);

    if (options?.syncCloud !== false && userRef.current) {
      const activeTimerDoc = {
        activeBlockId: payload.activeBlockId ? payload.activeBlockId.slice(0, 64) : null,
        dateIso: payload.dateIso,
        scheduledStartMinutes: payload.scheduledStartMinutes ?? null,
        scheduledEndMinutes: payload.scheduledEndMinutes ?? null,
        timerTotalSeconds: payload.timerTotalSeconds,
        timerSecondsLeft: payload.timerSecondsLeft,
        timerEndTime: payload.timerEndTime,
        timerRunning: payload.timerRunning,
        breakActive: payload.breakActive,
        breakSecondsLeft: payload.breakSecondsLeft,
        breakEndTime: payload.breakEndTime,
      };
      void persistUserSettings({ activeTimer: activeTimerDoc });
    }
  };

  // Auth listener + private profile & userSettings sync
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setAuthBannerError(null);

      if (nextUser) {
        setDriveSyncStatus(getDriveAccessToken() ? 'idle' : 'needs-reconnect');
        const profilePath = `users/${nextUser.uid}`;
        try {
          const userDocRef = doc(db, 'users', nextUser.uid);
          const snap = await getDocCacheFirst(userDocRef);
          const displayName = (
            nextUser.displayName ||
            nextUser.email?.split('@')[0] ||
            'Student'
          ).slice(0, 100);
          const email = (nextUser.email || '').slice(0, 160);
          const photoURL = (nextUser.photoURL || '').slice(0, 500);

          if (snap && !snap.exists()) {
            await commitFirestoreOfflineSafe(
              setDoc(
                userDocRef,
                {
                  uid: nextUser.uid,
                  displayName,
                  email,
                  photoURL,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                },
                { merge: true },
              ),
              { onQueuedOffline: () => recordOfflineQueuedChange('firestore') },
            );
          } else if (snap && snap.exists()) {
            const existingData = snap.data();
            if (
              existingData.displayName !== displayName ||
              existingData.email !== email ||
              (existingData.photoURL || '') !== photoURL
            ) {
              await commitFirestoreOfflineSafe(
                setDoc(
                  userDocRef,
                  {
                    displayName,
                    email,
                    photoURL,
                    updatedAt: serverTimestamp(),
                  },
                  { merge: true },
                ),
                { onQueuedOffline: () => recordOfflineQueuedChange('firestore') },
              );
            }
          }

          // Load saved theme, 3D depth, alarm tunes, volume & quickPins from Firestore safely (cache-first when offline)
          const settingsRef = doc(db, 'userSettings', nextUser.uid);
          const settingsSnap = await getDocCacheFirst(settingsRef);
          let alreadySeededVault = false;
          if (settingsSnap && settingsSnap.exists()) {
            setHasSettingsDoc(true);
            const settingsData = settingsSnap.data();
            alreadySeededVault = Boolean(settingsData.vaultSeeded);
            if (isValidAppThemeId(settingsData.theme)) {
              setAppTheme(settingsData.theme);
            }
            if (typeof settingsData.enable3DDepth === 'boolean') {
              setEnable3DDepth(settingsData.enable3DDepth);
            } else if (settingsData.theme === '3d-tactile-glass') {
              setEnable3DDepth(true);
            }
            if (isValidAlarmTuneId(settingsData.alarmTune)) {
              setAlarmTune(settingsData.alarmTune);
            }
            if (isValidAlarmTuneId(settingsData.breakAlarmTune)) {
              setBreakAlarmTune(settingsData.breakAlarmTune);
            }
            if (
              typeof settingsData.alarmVolume === 'number' &&
              Number.isFinite(settingsData.alarmVolume)
            ) {
              setAlarmVolume(Math.max(0, Math.min(100, Math.round(settingsData.alarmVolume))));
            }
            if (isValidAmbientFocusSoundId(settingsData.ambientSound)) {
              setAmbientSound(settingsData.ambientSound);
            }
            if (typeof settingsData.ambientEnabled === 'boolean') {
              setAmbientEnabled(settingsData.ambientEnabled);
            }
            if (typeof settingsData.keepScreenAwake === 'boolean') {
              setKeepScreenAwake(settingsData.keepScreenAwake);
            }
            if (typeof settingsData.targetExamName === 'string') {
              setTargetExamName(sanitizeTargetExamName(settingsData.targetExamName));
            }
            if (typeof settingsData.targetExamDate === 'string') {
              setTargetExamDate(sanitizeTargetExamDate(settingsData.targetExamDate));
            }
            if (Array.isArray(settingsData.quickPins)) {
              setCloudQuickPins(sanitizeQuickPins(settingsData.quickPins));
            } else {
              setCloudQuickPins([]);
            }
            if (Array.isArray(settingsData.customEvents)) {
              setCloudCustomEvents(normalizeCustomCalendarEvents(settingsData.customEvents));
            } else {
              setCloudCustomEvents([]);
            }
            if ('vaultPin' in settingsData) {
              const cloudPin = normalizeVaultPinValue(settingsData.vaultPin);
              setCloudVaultPin(cloudPin);
              saveStoredVaultPinRecord(cloudPin);
            } else {
              setCloudVaultPin(loadStoredVaultPinRecord());
            }

            // Restore cloud timestamp-backed active timer if local device has no active running timer
            const cloudTimer =
              settingsData.activeTimer && typeof settingsData.activeTimer === 'object'
                ? (settingsData.activeTimer as Record<string, unknown>)
                : null;
            if (
              cloudTimer &&
              !timerRunningRef.current &&
              !breakActiveRef.current &&
              (!activeBlockIdRef.current || Boolean(cloudTimer.timerRunning || cloudTimer.breakActive))
            ) {
              const cBlockId =
                typeof cloudTimer.activeBlockId === 'string' ? cloudTimer.activeBlockId : null;
              const cDateIso =
                typeof cloudTimer.dateIso === 'string'
                  ? cloudTimer.dateIso
                  : getTodayClampedIso();
              const cTotal =
                typeof cloudTimer.timerTotalSeconds === 'number' && cloudTimer.timerTotalSeconds > 0
                  ? Math.round(cloudTimer.timerTotalSeconds)
                  : 3600;
              const cRunning = Boolean(cloudTimer.timerRunning && cBlockId);
              const cEndMs =
                cRunning && typeof cloudTimer.timerEndTime === 'number'
                  ? Math.round(cloudTimer.timerEndTime)
                  : null;
              const cLeft = cEndMs
                ? Math.max(0, Math.ceil((cEndMs - Date.now()) / 1000))
                : typeof cloudTimer.timerSecondsLeft === 'number'
                  ? Math.max(0, Math.round(cloudTimer.timerSecondsLeft))
                  : cTotal;

              const cBreakActive = Boolean(cloudTimer.breakActive);
              const cBreakEndMs =
                cBreakActive && typeof cloudTimer.breakEndTime === 'number'
                  ? Math.round(cloudTimer.breakEndTime)
                  : null;
              const cBreakLeft = cBreakEndMs
                ? Math.max(0, Math.ceil((cBreakEndMs - Date.now()) / 1000))
                : typeof cloudTimer.breakSecondsLeft === 'number'
                  ? Math.max(0, Math.round(cloudTimer.breakSecondsLeft))
                  : 300;

              if (cBlockId && !isFutureDateIso(cDateIso)) {
                const cSchedStart =
                  typeof cloudTimer.scheduledStartMinutes === 'number'
                    ? Math.max(0, Math.min(1440, Math.round(cloudTimer.scheduledStartMinutes)))
                    : null;
                const cSchedEnd =
                  typeof cloudTimer.scheduledEndMinutes === 'number'
                    ? Math.max(0, Math.min(1440, Math.round(cloudTimer.scheduledEndMinutes)))
                    : null;
                const cloudWindow =
                  cSchedStart !== null && cSchedEnd !== null
                    ? evaluateSlotTimeWindow(cDateIso, cSchedStart, cSchedEnd, new Date())
                    : null;
                if (cloudWindow?.status !== 'upcoming') {
                  const canAutoRun = !cloudWindow || cloudWindow.status === 'active';
                  const safeRunning = cRunning && canAutoRun && cLeft > 0;
                  const safeBreak = cBreakActive && canAutoRun && cBreakLeft > 0;
                  setActiveBlockId(cBlockId);
                  setActiveTimerDateIso(cDateIso);
                  activeTimerDateIsoRef.current = cDateIso;
                  const nextRange =
                    cSchedStart !== null && cSchedEnd !== null
                      ? { startMinutes: cSchedStart, endMinutes: cSchedEnd }
                      : null;
                  setActiveTimerScheduledRange(nextRange);
                  activeTimerScheduledRangeRef.current = nextRange;
                  setTimerTotalSeconds(cTotal);
                  setTimerSecondsLeft(cLeft);
                  timerEndTimeRef.current = safeRunning && cLeft > 0 ? cEndMs : null;
                  setTimerRunning(safeRunning);
                  breakEndTimeRef.current = safeBreak && cBreakLeft > 0 ? cBreakEndMs : null;
                  setBreakActive(safeBreak);
                  setBreakSecondsLeft(cBreakLeft);
                  saveTimerSnapshot(
                    {
                      activeBlockId: cBlockId,
                      dateIso: cDateIso,
                      scheduledStartMinutes: cSchedStart,
                      scheduledEndMinutes: cSchedEnd,
                      timerTotalSeconds: cTotal,
                      timerSecondsLeft: cLeft,
                      timerEndTime: safeRunning && cLeft > 0 ? cEndMs : null,
                      timerRunning: safeRunning,
                      breakActive: safeBreak,
                      breakSecondsLeft: cBreakLeft,
                      breakEndTime: safeBreak && cBreakLeft > 0 ? cBreakEndMs : null,
                    },
                    { syncCloud: false },
                  );
                  if (cRunning && cLeft <= 0 && canAutoRun) {
                    pendingFinishedOnLoadRef.current = { blockId: cBlockId, dateIso: cDateIso };
                  }
                }
              }
            }
          } else if (settingsSnap) {
            setHasSettingsDoc(false);
            setCloudQuickPins([]);
            setCloudCustomEvents([]);
            setCloudVaultPin(loadStoredVaultPinRecord());
          }

          // One-time starter teacher folders seeding for Study Vault (online only to protect offline cold starts)
          if (!alreadySeededVault && isAppOnline() && settingsSnap !== null) {
            const existingFoldersSnap = await getDocs(
              query(
                collection(db, 'users', nextUser.uid, 'vaultFolders'),
                where('ownerId', '==', nextUser.uid),
                limit(1),
              ),
            );
            if (existingFoldersSnap.empty) {
              const starterBatch = writeBatch(db);
              for (const starter of STARTER_VAULT_FOLDERS) {
                const fRef = doc(db, 'users', nextUser.uid, 'vaultFolders', starter.id);
                starterBatch.set(
                  fRef,
                  {
                    ownerId: nextUser.uid,
                    name: starter.name,
                    teacherName: starter.teacherName,
                    color: starter.color,
                    isStarter: true,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                  },
                  { merge: true },
                );
              }
              await commitFirestoreOfflineSafe(starterBatch.commit(), {
                onQueuedOffline: () => recordOfflineQueuedChange('firestore'),
              });
            }

            if (settingsSnap.exists()) {
              await commitFirestoreOfflineSafe(
                setDoc(
                  settingsRef,
                  { vaultSeeded: true, updatedAt: serverTimestamp() },
                  { merge: true },
                ),
                { onQueuedOffline: () => recordOfflineQueuedChange('firestore') },
              );
            } else {
              await commitFirestoreOfflineSafe(
                setDoc(
                  settingsRef,
                  {
                    uid: nextUser.uid,
                    theme: appThemeRef.current,
                    quickPins: quickPinsRef.current,
                    alarmTune: alarmTuneRef.current,
                    breakAlarmTune: breakAlarmTuneRef.current,
                    alarmVolume: alarmVolumeRef.current,
                    ambientSound: ambientSoundRef.current,
                    ambientEnabled: ambientEnabledRef.current,
                    enable3DDepth: enable3DDepthRef.current,
                    keepScreenAwake: keepScreenAwakeRef.current,
                    targetExamName: targetExamNameRef.current,
                    targetExamDate: targetExamDateRef.current,
                    vaultSeeded: true,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                  },
                  { merge: true },
                ),
                { onQueuedOffline: () => recordOfflineQueuedChange('firestore') },
              );
              setHasSettingsDoc(true);
            }
          }
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.WRITE, profilePath);
          } catch (wrapped) {
            setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
          }
        }
      } else {
        stopAmbientFocusLoop();
        clearDriveAccessToken();
        driveFolderIdsRef.current = null;
        initialDriveRestoreUidRef.current = null;
        driveBaselineReadyUidRef.current = null;
        guestSyncHandledUidRef.current = null;
        cloudCacheHydratedUidRef.current = null;
        offlineSyncMetaRef.current = EMPTY_SYNC_QUEUE_META;
        setOfflineSyncMeta(EMPTY_SYNC_QUEUE_META);
        setIsFlushingOfflineQueue(false);
        setDriveSyncStatus('idle');
        setDriveLastSyncedAt(null);
        setCloudDayTemplates({});
        setCloudDailyLogs({});
        setCloudMockTests({});
        setCloudQuickPins([]);
        setCloudCustomEvents([]);
        setCloudVaultPin(null);
        setCloudSubjects([]);
        setCloudSessions([]);
        setCloudTasks([]);
        setCloudVaultFolders([]);
        setCloudVaultFiles([]);
        setCloudSyllabusProgress([]);
        setHasSettingsDoc(false);
      }
    });

    return unsubscribe;
  }, []);

  // Firestore real-time listeners + encrypted offline cache hydration gated on authReady + uid
  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!authReady || !uid) return;
    let cancelled = false;

    const hydrateOfflineCloudCache = async () => {
      try {
        const queueMeta = await loadOfflineSyncQueueMeta(uid);
        if (!cancelled) {
          offlineSyncMetaRef.current = queueMeta;
          setOfflineSyncMeta(queueMeta);
        }

        const cached = await loadEncryptedCloudCache(uid);
        if (!cancelled && cached) {
          if (
            cached.dayTemplates &&
            Object.keys(cached.dayTemplates).length > 0 &&
            Object.keys(cloudDayTemplatesRef.current).length === 0
          ) {
            setCloudDayTemplates(cached.dayTemplates);
          }
          if (
            cached.dailyLogs &&
            Object.keys(cached.dailyLogs).length > 0 &&
            Object.keys(cloudDailyLogsRef.current).length === 0
          ) {
            setCloudDailyLogs(cached.dailyLogs);
          }
          if (
            cached.mockTests &&
            Object.keys(cached.mockTests).length > 0 &&
            Object.keys(cloudMockTestsRef.current).length === 0
          ) {
            setCloudMockTests(cached.mockTests);
          }
          if (Array.isArray(cached.quickPins) && cached.quickPins.length > 0) {
            setCloudQuickPins((prev) => (prev.length > 0 ? prev : cached.quickPins));
          }
          if (Array.isArray(cached.customEvents) && cached.customEvents.length > 0) {
            setCloudCustomEvents((prev) => (prev.length > 0 ? prev : cached.customEvents));
          }
          if (cached.vaultPin) {
            const cachedPin = normalizeVaultPinValue(cached.vaultPin);
            if (cachedPin) {
              setCloudVaultPin((prev) => prev ?? cachedPin);
            }
          }
          if (Array.isArray(cached.subjects) && cached.subjects.length > 0) {
            setCloudSubjects((prev) => (prev.length > 0 ? prev : cached.subjects));
          }
          if (Array.isArray(cached.sessions) && cached.sessions.length > 0) {
            setCloudSessions((prev) => (prev.length > 0 ? prev : cached.sessions));
          }
          if (Array.isArray(cached.tasks) && cached.tasks.length > 0) {
            setCloudTasks((prev) => (prev.length > 0 ? prev : cached.tasks));
          }
          if (Array.isArray(cached.vaultFolders) && cached.vaultFolders.length > 0) {
            setCloudVaultFolders((prev) => (prev.length > 0 ? prev : cached.vaultFolders));
          }
          if (Array.isArray(cached.vaultFiles) && cached.vaultFiles.length > 0) {
            setCloudVaultFiles((prev) => (prev.length > 0 ? prev : cached.vaultFiles));
          }
          if (Array.isArray(cached.syllabusProgress) && cached.syllabusProgress.length > 0) {
            setCloudSyllabusProgress((prev) =>
              prev.length > 0 ? prev : cached.syllabusProgress ?? [],
            );
          }
          if (!isAppOnline()) {
            setLoadingData(false);
          }
        }
      } catch {
        // ignore cache read failures
      } finally {
        if (!cancelled) {
          cloudCacheHydratedUidRef.current = uid;
        }
      }
    };

    void hydrateOfflineCloudCache();
    return () => {
      cancelled = true;
    };
  }, [authReady, uid]);

  // Mirror signed-in Firestore state into AES-GCM encrypted local cache for instant cold offline boot
  useEffect(() => {
    if (!uid || cloudCacheHydratedUidRef.current !== uid) return;
    const bundle: OfflineCloudCachePayload = {
      schemaVersion: 2,
      updatedAt: new Date().toISOString(),
      quickPins: cloudQuickPins,
      customEvents: cloudCustomEvents,
      vaultPin: cloudVaultPin,
      dayTemplates: cloudDayTemplates,
      dailyLogs: cloudDailyLogs,
      mockTests: cloudMockTests,
      subjects: cloudSubjects,
      sessions: cloudSessions,
      tasks: cloudTasks,
      vaultFolders: cloudVaultFolders,
      vaultFiles: cloudVaultFiles,
      syllabusProgress: cloudSyllabusProgress,
    };
    const timer = window.setTimeout(() => {
      void saveEncryptedCloudCache(uid, bundle);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [
    uid,
    cloudQuickPins,
    cloudCustomEvents,
    cloudVaultPin,
    cloudDayTemplates,
    cloudDailyLogs,
    cloudMockTests,
    cloudSubjects,
    cloudSessions,
    cloudTasks,
    cloudVaultFolders,
    cloudVaultFiles,
    cloudSyllabusProgress,
  ]);

  useEffect(() => {
    if (!authReady || !uid) {
      setLoadingData(false);
      return;
    }

    setLoadingData(true);
    let templatesLoaded = false;
    let logsLoaded = false;
    let mocksLoaded = false;
    const markDone = () => {
      if (templatesLoaded && logsLoaded && mocksLoaded) {
        setLoadingData(false);
      }
    };

    const unsubTemplates = onSnapshot(
      query(collection(db, 'dayTemplates'), where('ownerId', '==', uid), limit(500)),
      (snap) => {
        if (
          !isAppOnline() &&
          snap.metadata.fromCache &&
          snap.docs.length === 0 &&
          Object.keys(cloudDayTemplatesRef.current).length > 0
        ) {
          templatesLoaded = true;
          markDone();
          return;
        }
        const map: Record<string, DayTemplate> = {};
        for (const d of snap.docs) {
          const normalized = normalizeDayTemplate(d.id, d.data(), uid);
          if (normalized) {
            map[normalized.dateKey] = normalized;
          }
        }
        setCloudDayTemplates(map);
        templatesLoaded = true;
        markDone();
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'dayTemplates');
        } catch (wrapped) {
          setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      },
    );

    const unsubLogs = onSnapshot(
      query(collection(db, 'dailyLogs'), where('ownerId', '==', uid), limit(500)),
      (snap) => {
        if (
          !isAppOnline() &&
          snap.metadata.fromCache &&
          snap.docs.length === 0 &&
          Object.keys(cloudDailyLogsRef.current).length > 0
        ) {
          logsLoaded = true;
          markDone();
          return;
        }
        const map: Record<string, DailyLog> = {};
        for (const d of snap.docs) {
          const normalized = normalizeDailyLog(d.id, d.data(), uid);
          if (normalized) {
            map[normalized.date] = normalized;
          }
        }
        setCloudDailyLogs(map);
        logsLoaded = true;
        markDone();
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'dailyLogs');
        } catch (wrapped) {
          setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      },
    );

    const unsubMocks = onSnapshot(
      query(collection(db, 'mockTests'), where('ownerId', '==', uid), limit(500)),
      (snap) => {
        if (
          !isAppOnline() &&
          snap.metadata.fromCache &&
          snap.docs.length === 0 &&
          Object.keys(cloudMockTestsRef.current).length > 0
        ) {
          mocksLoaded = true;
          markDone();
          return;
        }
        const map: Record<string, MockTestLog> = {};
        for (const d of snap.docs) {
          const normalized = normalizeMockTestLog(d.id, d.data(), uid);
          if (normalized) {
            map[normalized.date] = normalized;
          }
        }
        setCloudMockTests(map);
        mocksLoaded = true;
        markDone();
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'mockTests');
        } catch (wrapped) {
          setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      },
    );

    const unsubSubjects = onSnapshot(
      query(collection(db, 'subjects'), where('ownerId', '==', uid), limit(200)),
      (snap) => {
        if (
          !isAppOnline() &&
          snap.metadata.fromCache &&
          snap.docs.length === 0 &&
          cloudSubjectsRef.current.length > 0
        ) {
          return;
        }
        const list = snap.docs
          .map((d) => normalizeSubject(d.id, d.data(), uid))
          .filter((item): item is Subject => item !== null);
        setCloudSubjects(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'subjects');
        } catch (wrapped) {
          setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      },
    );

    const unsubSessions = onSnapshot(
      query(collection(db, 'sessions'), where('ownerId', '==', uid), limit(200)),
      (snap) => {
        if (
          !isAppOnline() &&
          snap.metadata.fromCache &&
          snap.docs.length === 0 &&
          cloudSessionsRef.current.length > 0
        ) {
          return;
        }
        const list = snap.docs
          .map((d) => normalizeStudySession(d.id, d.data(), uid))
          .filter((item): item is StudySession => item !== null);
        setCloudSessions(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'sessions');
        } catch (wrapped) {
          setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      },
    );

    const unsubTasks = onSnapshot(
      query(collection(db, 'tasks'), where('ownerId', '==', uid), limit(200)),
      (snap) => {
        if (
          !isAppOnline() &&
          snap.metadata.fromCache &&
          snap.docs.length === 0 &&
          cloudTasksRef.current.length > 0
        ) {
          return;
        }
        const list = snap.docs
          .map((d) => normalizeStudyTask(d.id, d.data(), uid))
          .filter((item): item is StudyTask => item !== null);
        setCloudTasks(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'tasks');
        } catch (wrapped) {
          setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      },
    );

    const unsubVaultFolders = onSnapshot(
      query(
        collection(db, 'users', uid, 'vaultFolders'),
        where('ownerId', '==', uid),
        limit(100),
      ),
      (snap) => {
        if (
          !isAppOnline() &&
          snap.metadata.fromCache &&
          snap.docs.length === 0 &&
          cloudVaultFoldersRef.current.length > 0
        ) {
          return;
        }
        const list = snap.docs
          .map((d) => normalizeVaultFolder(d.id, d.data(), uid))
          .filter((item): item is VaultFolder => item !== null);
        setCloudVaultFolders(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/vaultFolders`);
        } catch (wrapped) {
          setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      },
    );

    const unsubVaultFiles = onSnapshot(
      query(
        collection(db, 'users', uid, 'vaultFiles'),
        where('ownerId', '==', uid),
        limit(300),
      ),
      (snap) => {
        if (
          !isAppOnline() &&
          snap.metadata.fromCache &&
          snap.docs.length === 0 &&
          cloudVaultFilesRef.current.length > 0
        ) {
          return;
        }
        const list = snap.docs
          .map((d) => normalizeVaultFile(d.id, d.data(), uid))
          .filter((item): item is VaultFile => item !== null);
        setCloudVaultFiles(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/vaultFiles`);
        } catch (wrapped) {
          setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      },
    );

    const unsubSyllabus = onSnapshot(
      query(
        collection(db, 'users', uid, 'syllabusProgress'),
        where('ownerId', '==', uid),
        limit(300),
      ),
      (snap) => {
        if (
          !isAppOnline() &&
          snap.metadata.fromCache &&
          snap.docs.length === 0 &&
          cloudSyllabusProgressRef.current.length > 0
        ) {
          return;
        }
        const list = snap.docs
          .map((d) => normalizeSyllabusTopic(d.id, d.data(), uid))
          .filter((item): item is SyllabusTopic => item !== null);
        setCloudSyllabusProgress(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/syllabusProgress`);
        } catch (wrapped) {
          setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      },
    );

    return () => {
      unsubTemplates();
      unsubLogs();
      unsubMocks();
      unsubSubjects();
      unsubSessions();
      unsubTasks();
      unsubVaultFolders();
      unsubVaultFiles();
      unsubSyllabus();
    };
  }, [authReady, uid]);

  // --- Save UserSettings (non-destructive merge, preserves existing user schedules/logs) ---
  const persistUserSettings = async (overrides?: {
    theme?: AppThemeId;
    quickPins?: string[];
    customEvents?: CustomCalendarEvent[];
    vaultPin?: VaultPinRecord | null;
    alarmTune?: AlarmTuneId;
    breakAlarmTune?: AlarmTuneId;
    alarmVolume?: number;
    ambientSound?: AmbientFocusSoundId;
    ambientEnabled?: boolean;
    enable3DDepth?: boolean;
    keepScreenAwake?: boolean;
    targetExamName?: string;
    targetExamDate?: string;
    activeTimer?: {
      activeBlockId: string | null;
      dateIso: string;
      scheduledStartMinutes?: number | null;
      scheduledEndMinutes?: number | null;
      timerTotalSeconds: number;
      timerSecondsLeft: number;
      timerEndTime: number | null;
      timerRunning: boolean;
      breakActive: boolean;
      breakSecondsLeft: number;
      breakEndTime: number | null;
    };
  }) => {
    const activeUser = userRef.current;
    if (!activeUser) return;
    const nextTheme = overrides?.theme ?? appThemeRef.current;
    const cleanPins = sanitizeQuickPins(overrides?.quickPins ?? quickPinsRef.current);
    const nextAlarmTune = overrides?.alarmTune ?? alarmTuneRef.current;
    const nextBreakAlarmTune = overrides?.breakAlarmTune ?? breakAlarmTuneRef.current;
    const nextVolume = Math.max(
      0,
      Math.min(100, Math.round(overrides?.alarmVolume ?? alarmVolumeRef.current)),
    );
    const nextAmbientSound = overrides?.ambientSound ?? ambientSoundRef.current;
    const nextAmbientEnabled = overrides?.ambientEnabled ?? ambientEnabledRef.current;
    const next3DDepth = overrides?.enable3DDepth ?? enable3DDepthRef.current;
    const nextKeepScreenAwake = overrides?.keepScreenAwake ?? keepScreenAwakeRef.current;
    const nextTargetExamName = sanitizeTargetExamName(
      overrides?.targetExamName ?? targetExamNameRef.current,
    );
    const nextTargetExamDate = sanitizeTargetExamDate(
      overrides?.targetExamDate ?? targetExamDateRef.current,
    );
    const cleanCustomEvents =
      overrides?.customEvents !== undefined
        ? normalizeCustomCalendarEvents(overrides.customEvents)
        : undefined;
    const nextVaultPin =
      overrides?.vaultPin !== undefined ? overrides.vaultPin : undefined;

    const path = `userSettings/${activeUser.uid}`;
    const ref = doc(db, 'userSettings', activeUser.uid);
    try {
      let exists = hasSettingsDoc;
      if (!exists) {
        const snap = await getDocCacheFirst(ref);
        exists = Boolean(snap?.exists());
      }
      if (!exists) {
        await commitFirestoreOfflineSafe(
          setDoc(
            ref,
            {
              uid: activeUser.uid,
              theme: nextTheme,
              quickPins: cleanPins,
              alarmTune: nextAlarmTune,
              breakAlarmTune: nextBreakAlarmTune,
              alarmVolume: nextVolume,
              ambientSound: nextAmbientSound,
              ambientEnabled: nextAmbientEnabled,
              enable3DDepth: next3DDepth,
              keepScreenAwake: nextKeepScreenAwake,
              targetExamName: nextTargetExamName,
              targetExamDate: nextTargetExamDate,
              ...(cleanCustomEvents !== undefined ? { customEvents: cleanCustomEvents } : {}),
              ...(nextVaultPin !== undefined ? { vaultPin: nextVaultPin } : {}),
              ...(overrides?.activeTimer ? { activeTimer: overrides.activeTimer } : {}),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            { merge: true },
          ),
          { onQueuedOffline: () => recordOfflineQueuedChange('both') },
        );
        setHasSettingsDoc(true);
      } else {
        await commitFirestoreOfflineSafe(
          setDoc(
            ref,
            {
              theme: nextTheme,
              quickPins: cleanPins,
              alarmTune: nextAlarmTune,
              breakAlarmTune: nextBreakAlarmTune,
              alarmVolume: nextVolume,
              ambientSound: nextAmbientSound,
              ambientEnabled: nextAmbientEnabled,
              enable3DDepth: next3DDepth,
              keepScreenAwake: nextKeepScreenAwake,
              targetExamName: nextTargetExamName,
              targetExamDate: nextTargetExamDate,
              ...(cleanCustomEvents !== undefined ? { customEvents: cleanCustomEvents } : {}),
              ...(nextVaultPin !== undefined ? { vaultPin: nextVaultPin } : {}),
              ...(overrides?.activeTimer ? { activeTimer: overrides.activeTimer } : {}),
              updatedAt: serverTimestamp(),
            },
            { merge: true },
          ),
          { onQueuedOffline: () => recordOfflineQueuedChange('both') },
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  // --- Save Daily Log Helper ---
  const userRef = useRef(user);
  userRef.current = user;
  const dailyLogsRef = useRef(dailyLogs);
  dailyLogsRef.current = dailyLogs;
  const dayTemplatesRef = useRef(dayTemplates);
  dayTemplatesRef.current = dayTemplates;
  const mockTestsRef = useRef(mockTests);
  mockTestsRef.current = mockTests;
  const subjectsRef = useRef(subjects);
  subjectsRef.current = subjects;
  const sessionsRef = useRef(sessions);
  sessionsRef.current = sessions;
  const tasksRef = useRef(tasks);
  tasksRef.current = tasks;
  const vaultFoldersRef = useRef(vaultFolders);
  vaultFoldersRef.current = vaultFolders;
  const vaultFilesRef = useRef(vaultFiles);
  vaultFilesRef.current = vaultFiles;
  const cloudSubjectsRef = useRef(cloudSubjects);
  cloudSubjectsRef.current = cloudSubjects;
  const cloudDayTemplatesRef = useRef(cloudDayTemplates);
  cloudDayTemplatesRef.current = cloudDayTemplates;
  const cloudDailyLogsRef = useRef(cloudDailyLogs);
  cloudDailyLogsRef.current = cloudDailyLogs;
  const cloudMockTestsRef = useRef(cloudMockTests);
  cloudMockTestsRef.current = cloudMockTests;
  const cloudSessionsRef = useRef(cloudSessions);
  cloudSessionsRef.current = cloudSessions;
  const cloudTasksRef = useRef(cloudTasks);
  cloudTasksRef.current = cloudTasks;
  const cloudVaultFoldersRef = useRef(cloudVaultFolders);
  cloudVaultFoldersRef.current = cloudVaultFolders;
  const cloudVaultFilesRef = useRef(cloudVaultFiles);
  cloudVaultFilesRef.current = cloudVaultFiles;
  const driveFolderIdsRef = useRef<{
    uid: string;
    rootFolderId: string;
    vaultFolderId: string;
  } | null>(null);
  const driveSyncInFlightRef = useRef<boolean>(false);
  const suppressNextAutoDriveSyncRef = useRef<boolean>(false);
  const initialDriveRestoreUidRef = useRef<string | null>(null);
  const driveBaselineReadyUidRef = useRef<string | null>(null);

  const persistDailyLog = async (
    dateIso: string,
    nextCompletedIds: string[],
    nextNotes: string,
    blocksForDate: DailyScheduleBlock[],
  ): Promise<number> => {
    const validIds = Array.from(new Set(nextCompletedIds)).slice(0, 30);
    const totalBlocks = Math.min(30, blocksForDate.length);
    const completedBlocks = blocksForDate.filter((b) => validIds.includes(b.id));
    const completedCount = Math.min(30, completedBlocks.length);
    const totalScheduledMinutes = Math.min(
      1440,
      blocksForDate.reduce((s, b) => s + b.timerMinutes, 0),
    );
    const existingLog = dailyLogsRef.current[dateIso];
    const preservedClassMinutes = existingLog?.classMinutes ?? 0;
    const preservedCatchUpMinutes = existingLog?.catchUpMinutes ?? 0;
    const preservedDistractionAlerts = existingLog?.distractionAlerts ?? 0;
    const completedMinutes = Math.min(
      1440,
      completedBlocks.reduce((s, b) => s + b.timerMinutes, 0) + preservedCatchUpMinutes,
    );
    const scorePercent =
      totalBlocks > 0 ? Math.round((completedCount / totalBlocks) * 100) : 0;
    const cleanNotes = sanitizePlainText(nextNotes, 2000);

    if (!user) {
      markGuestDirty();
      setPreviewDailyLogs((prev) => ({
        ...prev,
        [dateIso]: {
          id: `preview_${dateIso}`,
          ownerId: 'preview',
          date: dateIso,
          notes: cleanNotes,
          completedBlockIds: validIds,
          totalBlocks,
          completedCount,
          completedMinutes,
          totalScheduledMinutes,
          scorePercent,
          classMinutes: prev[dateIso]?.classMinutes ?? preservedClassMinutes,
          catchUpMinutes: prev[dateIso]?.catchUpMinutes ?? preservedCatchUpMinutes,
          distractionAlerts: prev[dateIso]?.distractionAlerts ?? preservedDistractionAlerts,
        },
      }));
      return scorePercent;
    }

    const docId = `${user.uid}_${dateIso}`;
    const logRef = doc(db, 'dailyLogs', docId);
    if (!isAppOnline()) {
      setCloudDailyLogs((prev) => ({
        ...prev,
        [dateIso]: {
          id: docId,
          ownerId: user.uid,
          date: dateIso,
          notes: cleanNotes,
          completedBlockIds: validIds,
          totalBlocks,
          completedCount,
          completedMinutes,
          totalScheduledMinutes,
          scorePercent,
          classMinutes: prev[dateIso]?.classMinutes ?? preservedClassMinutes,
          catchUpMinutes: prev[dateIso]?.catchUpMinutes ?? preservedCatchUpMinutes,
          distractionAlerts: prev[dateIso]?.distractionAlerts ?? preservedDistractionAlerts,
        },
      }));
    }
    try {
      let existsAlready = Boolean(dailyLogsRef.current[dateIso]);
      if (!existsAlready) {
        const existingSnap = await getDocCacheFirst(logRef);
        existsAlready = Boolean(existingSnap?.exists());
      }
      if (!existsAlready) {
        await commitFirestoreOfflineSafe(
          setDoc(
            logRef,
            {
              ownerId: user.uid,
              date: dateIso,
              notes: cleanNotes,
              completedBlockIds: validIds,
              totalBlocks,
              completedCount,
              completedMinutes,
              totalScheduledMinutes,
              scorePercent,
              classMinutes: preservedClassMinutes,
              catchUpMinutes: preservedCatchUpMinutes,
              distractionAlerts: preservedDistractionAlerts,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            { merge: true },
          ),
          { onQueuedOffline: () => recordOfflineQueuedChange('both') },
        );
      } else {
        await commitFirestoreOfflineSafe(
          setDoc(
            logRef,
            {
              notes: cleanNotes,
              completedBlockIds: validIds,
              totalBlocks,
              completedCount,
              completedMinutes,
              totalScheduledMinutes,
              scorePercent,
              updatedAt: serverTimestamp(),
            },
            { merge: true },
          ),
          { onQueuedOffline: () => recordOfflineQueuedChange('both') },
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `dailyLogs/${docId}`);
    }
    return scorePercent;
  };

  const incrementDailyMetrics = async (
    dateIso: string,
    delta: { addClassMinutes?: number; addDistractionAlerts?: number },
  ) => {
    const addClass = Math.max(0, Math.round(delta.addClassMinutes ?? 0));
    const addAlerts = Math.max(0, Math.round(delta.addDistractionAlerts ?? 0));
    if (addClass === 0 && addAlerts === 0) return;

    const existing = dailyLogsRef.current[dateIso];
    const nextClassMinutes = Math.min(1440, (existing?.classMinutes ?? 0) + addClass);
    const nextDistractionAlerts = Math.min(500, (existing?.distractionAlerts ?? 0) + addAlerts);

    if (!user) {
      markGuestDirty();
      setPreviewDailyLogs((prev) => {
        const cur = prev[dateIso];
        const blocksForDate =
          previewDayTemplates[dateIso]?.blocks ??
          previewDayTemplates['default']?.blocks ??
          DEFAULT_DAILY_SCHEDULE;
        const totalBlocks = cur?.totalBlocks ?? Math.min(30, blocksForDate.length);
        const totalSched =
          cur?.totalScheduledMinutes ??
          Math.min(1440, blocksForDate.reduce((s, b) => s + b.timerMinutes, 0));
        return {
          ...prev,
          [dateIso]: {
            id: cur?.id ?? `preview_${dateIso}`,
            ownerId: 'preview',
            date: dateIso,
            notes: cur?.notes ?? '',
            completedBlockIds: cur?.completedBlockIds ?? [],
            totalBlocks,
            completedCount: cur?.completedCount ?? 0,
            completedMinutes: cur?.completedMinutes ?? 0,
            totalScheduledMinutes: totalSched,
            scorePercent: cur?.scorePercent ?? 0,
            classMinutes: Math.min(1440, (cur?.classMinutes ?? 0) + addClass),
            distractionAlerts: Math.min(500, (cur?.distractionAlerts ?? 0) + addAlerts),
          },
        };
      });
      return;
    }

    const docId = `${user.uid}_${dateIso}`;
    const logRef = doc(db, 'dailyLogs', docId);
    const blocksForDate =
      dayTemplates[dateIso]?.blocks ??
      dayTemplates['default']?.blocks ??
      DEFAULT_DAILY_SCHEDULE;
    if (!isAppOnline()) {
      setCloudDailyLogs((prev) => {
        const cur = prev[dateIso];
        return {
          ...prev,
          [dateIso]: {
            id: docId,
            ownerId: user.uid,
            date: dateIso,
            notes: cur?.notes ?? '',
            completedBlockIds: cur?.completedBlockIds ?? [],
            totalBlocks: cur?.totalBlocks ?? Math.min(30, blocksForDate.length),
            completedCount: cur?.completedCount ?? 0,
            completedMinutes: cur?.completedMinutes ?? 0,
            totalScheduledMinutes:
              cur?.totalScheduledMinutes ??
              Math.min(1440, blocksForDate.reduce((s, b) => s + b.timerMinutes, 0)),
            scorePercent: cur?.scorePercent ?? 0,
            classMinutes: nextClassMinutes,
            distractionAlerts: nextDistractionAlerts,
          },
        };
      });
    }
    try {
      let existsAlready = Boolean(existing);
      if (!existsAlready) {
        const snap = await getDocCacheFirst(logRef);
        existsAlready = Boolean(snap?.exists());
      }
      if (!existsAlready) {
        await commitFirestoreOfflineSafe(
          setDoc(
            logRef,
            {
              ownerId: user.uid,
              date: dateIso,
              notes: '',
              completedBlockIds: [],
              totalBlocks: Math.min(30, blocksForDate.length),
              completedCount: 0,
              completedMinutes: 0,
              totalScheduledMinutes: Math.min(
                1440,
                blocksForDate.reduce((s, b) => s + b.timerMinutes, 0),
              ),
              scorePercent: 0,
              classMinutes: nextClassMinutes,
              distractionAlerts: nextDistractionAlerts,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            { merge: true },
          ),
          { onQueuedOffline: () => recordOfflineQueuedChange('both') },
        );
      } else {
        await commitFirestoreOfflineSafe(
          setDoc(
            logRef,
            {
              classMinutes: nextClassMinutes,
              distractionAlerts: nextDistractionAlerts,
              updatedAt: serverTimestamp(),
            },
            { merge: true },
          ),
          { onQueuedOffline: () => recordOfflineQueuedChange('both') },
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `dailyLogs/${docId}`);
    }
  };

  // --- Save Mock Test Log Helper ---
  const handleSaveMockTest = async (payload: Omit<MockTestLog, 'id' | 'ownerId'>) => {
    const totalMarks = Math.max(1, Math.min(10000, Number(payload.totalMarks) || 100));
    const marksScored = Math.max(0, Math.min(10000, Number(payload.marksScored) || 0));
    const percentage = Math.max(
      0,
      Math.min(100, Math.round((marksScored / totalMarks) * 1000) / 10),
    );
    const timeTakenMinutes = Math.max(
      0,
      Math.min(600, Math.round(Number(payload.timeTakenMinutes) || 0)),
    );
    const examName = (payload.examName || '').trim().slice(0, 100);
    const weakTopics = (payload.weakTopics || '').trim().slice(0, 600);

    if (!user) {
      markGuestDirty();
      setPreviewMockTests((prev) => ({
        ...prev,
        [payload.date]: {
          id: `preview_mock_${payload.date}`,
          ownerId: 'preview',
          date: payload.date,
          enabled: payload.enabled,
          examName,
          marksScored,
          totalMarks,
          percentage,
          timeTakenMinutes,
          weakTopics,
        },
      }));
      return;
    }

    const docId = `${user.uid}_${payload.date}`;
    const ref = doc(db, 'mockTests', docId);
    if (!isAppOnline()) {
      setCloudMockTests((prev) => ({
        ...prev,
        [payload.date]: {
          id: docId,
          ownerId: user.uid,
          date: payload.date,
          enabled: payload.enabled,
          examName,
          marksScored,
          totalMarks,
          percentage,
          timeTakenMinutes,
          weakTopics,
        },
      }));
    }
    try {
      let existsAlready = Boolean(mockTestsRef.current[payload.date]);
      if (!existsAlready) {
        const existingSnap = await getDocCacheFirst(ref);
        existsAlready = Boolean(existingSnap?.exists());
      }
      if (!existsAlready) {
        await commitFirestoreOfflineSafe(
          setDoc(
            ref,
            {
              ownerId: user.uid,
              date: payload.date,
              enabled: payload.enabled,
              examName,
              marksScored,
              totalMarks,
              percentage,
              timeTakenMinutes,
              weakTopics,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            { merge: true },
          ),
          { onQueuedOffline: () => recordOfflineQueuedChange('both') },
        );
      } else {
        await commitFirestoreOfflineSafe(
          setDoc(
            ref,
            {
              enabled: payload.enabled,
              examName,
              marksScored,
              totalMarks,
              percentage,
              timeTakenMinutes,
              weakTopics,
              updatedAt: serverTimestamp(),
            },
            { merge: true },
          ),
          { onQueuedOffline: () => recordOfflineQueuedChange('both') },
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `mockTests/${docId}`);
    }
  };

  // --- Strict Focus Lock Fullscreen Helpers (Cross-Browser including Safari WebKit) ---
  const enterStrictFocusLock = () => {
    setFocusOverlayActive(true);
    try {
      const docEl = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void> | void;
      };
      const fsDoc = document as Document & {
        webkitFullscreenElement?: Element | null;
      };
      if (!document.fullscreenElement && !fsDoc.webkitFullscreenElement) {
        if (docEl.requestFullscreen) {
          void docEl.requestFullscreen().catch(() => {
            // Overlay fallback stays visible when browser blocks fullscreen API
          });
        } else if (docEl.webkitRequestFullscreen) {
          void Promise.resolve(docEl.webkitRequestFullscreen()).catch(() => {});
        }
      }
    } catch {
      // Fallback overlay handles focus lock cleanly
    }
  };

  const exitStrictFocusLockCleanly = () => {
    exitingFullscreenExpectedRef.current = true;
    setFocusOverlayActive(false);
    try {
      const fsDoc = document as Document & {
        webkitFullscreenElement?: Element | null;
        webkitExitFullscreen?: () => Promise<void> | void;
      };
      if (document.fullscreenElement && document.exitFullscreen) {
        void document.exitFullscreen().catch(() => {});
      } else if (fsDoc.webkitFullscreenElement && fsDoc.webkitExitFullscreen) {
        void Promise.resolve(fsDoc.webkitExitFullscreen()).catch(() => {});
      }
    } catch {
      // ignore
    }
    window.setTimeout(() => {
      exitingFullscreenExpectedRef.current = false;
    }, 350);
  };

  // --- Timer Completion Handler ---
  const completeBlockAndTriggerAlarm = async (
    block: DailyScheduleBlock,
    dateIso: string,
    blocksForDate: DailyScheduleBlock[],
  ) => {
    timerEndTimeRef.current = null;
    awayHiddenAtRef.current = null;
    setAwayCheckInState(null);
    exitStrictFocusLockCleanly();
    saveTimerSnapshot({
      timerRunning: false,
      timerSecondsLeft: 0,
      timerEndTime: null,
      awayHiddenAt: null,
    });

    startAlarmLoop(alarmTuneRef.current, alarmVolumeRef.current);
    notifyTimerCompleted({
      enabled: notifTimerEnabledRef.current,
      subjectName: block.subjectName,
      durationMinutes: block.timerMinutes,
      isBreak: false,
    });
    const existingLog = dailyLogsRef.current[dateIso];
    const currentCompleted = existingLog?.completedBlockIds ?? [];
    const nextCompleted = currentCompleted.includes(block.id)
      ? currentCompleted
      : [...currentCompleted, block.id];

    const scorePercent = await persistDailyLog(
      dateIso,
      nextCompleted,
      existingLog?.notes ?? '',
      blocksForDate,
    );

    setAlarmAlert({
      open: true,
      subjectName: block.subjectName,
      durationMinutes: block.timerMinutes,
      scorePercent,
    });
  };

  // Complete session if background timer reached 0 while browser was closed
  useEffect(() => {
    if (!pendingFinishedOnLoadRef.current) return;
    const pending = pendingFinishedOnLoadRef.current;
    pendingFinishedOnLoadRef.current = null;
    if (isFutureDateIso(pending.dateIso)) return;
    const blocksForPendingDate =
      dayTemplates[pending.dateIso]?.blocks ??
      dayTemplates['default']?.blocks ??
      DEFAULT_DAILY_SCHEDULE;
    const blk = blocksForPendingDate.find((b) => b.id === pending.blockId);
    if (blk) {
      void completeBlockAndTriggerAlarm(blk, pending.dateIso, blocksForPendingDate);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dayTemplates]);

  // Timestamp-backed Subject Countdown Interval
  useEffect(() => {
    if (!timerRunning) return;
    if (isFutureDateIso(activeTimerDateIsoRef.current)) {
      timerEndTimeRef.current = null;
      setTimerRunning(false);
      return;
    }
    if (!timerEndTimeRef.current) {
      timerEndTimeRef.current = Date.now() + Math.max(0, timerSecondsLeftRef.current) * 1000;
      saveTimerSnapshot({ timerRunning: true, timerEndTime: timerEndTimeRef.current });
    }

    const syncFromTimestamp = () => {
      const endMs = timerEndTimeRef.current;
      if (!endMs) return;
      const remaining = Math.max(0, Math.ceil((endMs - Date.now()) / 1000));
      setTimerSecondsLeft(remaining);
      if (remaining <= 0) {
        timerEndTimeRef.current = null;
        setTimerRunning(false);
        const finishedId = activeBlockIdRef.current;
        const dateIso = activeTimerDateIsoRef.current;
        if (isFutureDateIso(dateIso)) return;
        const blocksForDate = activeTimerBlocksRef.current;
        const finishedBlock = blocksForDate.find((b) => b.id === finishedId);
        if (finishedBlock) {
          void completeBlockAndTriggerAlarm(finishedBlock, dateIso, blocksForDate);
        }
      }
    };

    syncFromTimestamp();
    const interval = window.setInterval(syncFromTimestamp, 1000);
    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timerRunning]);

  // Timestamp-backed 5-Minute Break Countdown Interval
  useEffect(() => {
    if (!breakActive) return;
    if (!breakEndTimeRef.current) {
      breakEndTimeRef.current = Date.now() + Math.max(0, breakSecondsLeft) * 1000;
      saveTimerSnapshot({ breakActive: true, breakEndTime: breakEndTimeRef.current });
    }

    const syncBreakFromTimestamp = () => {
      const endMs = breakEndTimeRef.current;
      if (!endMs) return;
      const remaining = Math.max(0, Math.ceil((endMs - Date.now()) / 1000));
      setBreakSecondsLeft(remaining);
      if (remaining <= 0) {
        breakEndTimeRef.current = null;
        setBreakActive(false);
        saveTimerSnapshot({ breakActive: false, breakSecondsLeft: 0, breakEndTime: null });
        startBreakEndLoop(breakAlarmTuneRef.current, alarmVolumeRef.current);
        const activeBlk = activeTimerBlocksRef.current.find(
          (b) => b.id === activeBlockIdRef.current,
        );
        notifyTimerCompleted({
          enabled: notifTimerEnabledRef.current,
          subjectName: activeBlk?.subjectName ?? 'Study Session',
          isBreak: true,
        });
        setBreakFinishedAlert({
          open: true,
          subjectName: activeBlk?.subjectName ?? 'Study Session',
        });
      }
    };

    syncBreakFromTimestamp();
    const interval = window.setInterval(syncBreakFromTimestamp, 1000);
    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [breakActive]);

  // Live Class Watch Time Counter
  useEffect(() => {
    if (!classMode?.active) {
      setClassElapsedSeconds(0);
      return;
    }
    const tickClass = () => {
      setClassElapsedSeconds(
        Math.max(0, Math.floor((Date.now() - classMode.startedAtMs) / 1000)),
      );
    };
    tickClass();
    const id = window.setInterval(tickClass, 1000);
    return () => window.clearInterval(id);
  }, [classMode]);

  // --- Optional Screen Wake-Lock Lifecycle (Default OFF; never blocks lock-screen timer) ---
  const releaseScreenWakeLock = async () => {
    const sentinel = wakeLockSentinelRef.current;
    wakeLockSentinelRef.current = null;
    if (sentinel && !sentinel.released) {
      try {
        await sentinel.release();
      } catch {
        // ignore
      }
    }
  };

  const requestScreenWakeLock = async () => {
    if (!keepScreenAwakeRef.current) return;
    if (document.visibilityState !== 'visible') return;
    if (!timerRunningRef.current && !breakActiveRef.current) return;
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
    if (wakeLockSentinelRef.current && !wakeLockSentinelRef.current.released) return;

    try {
      const sentinel = await navigator.wakeLock.request('screen');
      if (
        !keepScreenAwakeRef.current ||
        (!timerRunningRef.current && !breakActiveRef.current)
      ) {
        void sentinel.release().catch(() => {});
        return;
      }
      wakeLockSentinelRef.current = sentinel;
      sentinel.addEventListener('release', () => {
        if (wakeLockSentinelRef.current === sentinel) {
          wakeLockSentinelRef.current = null;
        }
      });
    } catch {
      // Browser battery-saver or permission blocked; countdown still runs via exact endTime
    }
  };

  useEffect(() => {
    if (keepScreenAwake && (timerRunning || breakActive)) {
      void requestScreenWakeLock();
    } else {
      void releaseScreenWakeLock();
    }
  }, [keepScreenAwake, timerRunning, breakActive]);

  useEffect(() => {
    return () => {
      void releaseScreenWakeLock();
    };
  }, []);

  // Background Visibility / Screen Wake-Up Check-In + Strict Focus Distraction Guard
  useEffect(() => {
    const reconcileTimerOnWake = () => {
      if (keepScreenAwakeRef.current && (timerRunningRef.current || breakActiveRef.current)) {
        void requestScreenWakeLock();
      }

      if (timerRunningRef.current && timerEndTimeRef.current) {
        const remaining = Math.max(
          0,
          Math.ceil((timerEndTimeRef.current - Date.now()) / 1000),
        );
        setTimerSecondsLeft(remaining);
        if (remaining <= 0) {
          timerEndTimeRef.current = null;
          setTimerRunning(false);
          const ownerDateIso = activeTimerDateIsoRef.current;
          if (isFutureDateIso(ownerDateIso)) return;
          const finishedBlk = activeTimerBlocksRef.current.find(
            (b) => b.id === activeBlockIdRef.current,
          );
          if (finishedBlk) {
            void completeBlockAndTriggerAlarm(
              finishedBlk,
              ownerDateIso,
              activeTimerBlocksRef.current,
            );
          }
          return;
        }

        const hiddenAt = awayHiddenAtRef.current;
        if (
          hiddenAt &&
          !awayModalShownForSwitchRef.current &&
          !classModeRef.current?.active
        ) {
          const awayMs = Date.now() - hiddenAt;
          if (awayMs > 10_000) {
            awayModalShownForSwitchRef.current = true;
            const subj =
              activeTimerBlocksRef.current.find(
                (b) => b.id === activeBlockIdRef.current,
              )?.subjectName ?? 'Study Session';
            setAwayCheckInState({
              open: true,
              subjectName: subj,
              awayMs,
            });
          } else {
            awayHiddenAtRef.current = null;
            saveTimerSnapshot({ awayHiddenAt: null }, { syncCloud: false });
          }
        }
      }

      if (breakActiveRef.current && breakEndTimeRef.current) {
        const remBreak = Math.max(
          0,
          Math.ceil((breakEndTimeRef.current - Date.now()) / 1000),
        );
        setBreakSecondsLeft(remBreak);
        if (remBreak <= 0) {
          breakEndTimeRef.current = null;
          setBreakActive(false);
          saveTimerSnapshot({
            breakActive: false,
            breakSecondsLeft: 0,
            breakEndTime: null,
          });
          startBreakEndLoop(breakAlarmTuneRef.current, alarmVolumeRef.current);
          const activeBlk = activeTimerBlocksRef.current.find(
            (b) => b.id === activeBlockIdRef.current,
          );
          setBreakFinishedAlert({
            open: true,
            subjectName: activeBlk?.subjectName ?? 'Study Session',
          });
        }
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        void releaseScreenWakeLock();
        if (
          timerRunningRef.current &&
          !breakActiveRef.current &&
          !classModeRef.current?.active
        ) {
          awayHiddenAtRef.current = Date.now();
          awayModalShownForSwitchRef.current = false;
          saveTimerSnapshot({ awayHiddenAt: awayHiddenAtRef.current }, { syncCloud: false });

          if (strictFocusEnabledRef.current) {
            void incrementDailyMetrics(activeTimerDateIsoRef.current, {
              addDistractionAlerts: 1,
            });
          }
        }
        return;
      }

      if (document.visibilityState === 'visible') {
        reconcileTimerOnWake();
      }
    };

    const handleWindowFocusOrShow = () => {
      if (document.visibilityState === 'visible') {
        reconcileTimerOnWake();
      }
    };

    const handleFullscreenChange = () => {
      const fsDoc = document as Document & {
        webkitFullscreenElement?: Element | null;
      };
      if (
        !document.fullscreenElement &&
        !fsDoc.webkitFullscreenElement &&
        !exitingFullscreenExpectedRef.current &&
        strictFocusEnabledRef.current &&
        timerRunningRef.current &&
        !breakActiveRef.current &&
        !classModeRef.current?.active
      ) {
        void incrementDailyMetrics(activeTimerDateIsoRef.current, {
          addDistractionAlerts: 1,
        });
        showToast('Distraction alert recorded — exited fullscreen focus mode.');
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleWindowFocusOrShow);
    window.addEventListener('pageshow', handleWindowFocusOrShow);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleWindowFocusOrShow);
      window.removeEventListener('pageshow', handleWindowFocusOrShow);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener(
        'webkitfullscreenchange',
        handleFullscreenChange,
      );
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // --- Handlers ---
  const handleSignIn = async () => {
    setAuthBannerError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const token = credential?.accessToken ?? null;
      setDriveAccessToken(token);
      if (token) {
        initialDriveRestoreUidRef.current = null;
        setDriveSyncStatus('idle');
      } else {
        setDriveSyncStatus('needs-reconnect');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in could not be completed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthBannerError('Unable to sign in with Google. Please try again.');
      }
    }
  };

  const handleSignOut = async () => {
    stopAllStudyAudio();
    clearDriveAccessToken();
    driveFolderIdsRef.current = null;
    initialDriveRestoreUidRef.current = null;
    driveBaselineReadyUidRef.current = null;
    setDriveSyncStatus('idle');
    setDriveLastSyncedAt(null);
    timerEndTimeRef.current = null;
    breakEndTimeRef.current = null;
    awayHiddenAtRef.current = null;
    exitStrictFocusLockCleanly();
    setTimerRunning(false);
    setBreakActive(false);
    setClassMode(null);
    setAwayCheckInState(null);
    saveTimerSnapshot({
      timerRunning: false,
      timerEndTime: null,
      breakActive: false,
      breakEndTime: null,
      awayHiddenAt: null,
    });
    await signOut(auth);
  };

  const handleChangeTheme = async (nextTheme: AppThemeId) => {
    if (nextTheme !== 'true-amoled') {
      try {
        localStorage.setItem('cadence-pre-amoled-theme', nextTheme);
      } catch {
        // ignore
      }
    }
    setAppTheme(nextTheme);
    if (nextTheme === '3d-tactile-glass' || isScenicThemeId(nextTheme)) {
      setEnable3DDepth(true);
      await persistUserSettings({ theme: nextTheme, enable3DDepth: true });
    } else {
      await persistUserSettings({ theme: nextTheme });
    }
  };

  const handleToggleAmoledMode = () => {
    if (appTheme === 'true-amoled') {
      let restoreTheme: AppThemeId = 'minimal-light';
      try {
        const saved = localStorage.getItem('cadence-pre-amoled-theme');
        if (isValidAppThemeId(saved) && saved !== 'true-amoled') {
          restoreTheme = saved;
        }
      } catch {
        // ignore
      }
      void handleChangeTheme(restoreTheme);
      showToast('Switched back from True Dark / AMOLED mode.');
    } else {
      try {
        localStorage.setItem('cadence-pre-amoled-theme', appTheme);
      } catch {
        // ignore
      }
      void handleChangeTheme('true-amoled');
      showToast('True Dark / AMOLED Mode (#000000) enabled.');
    }
  };

  const handleSaveTargetExam = async (name: string, date: string) => {
    const cleanName = sanitizeTargetExamName(name);
    const cleanDate = sanitizeTargetExamDate(date);
    setTargetExamName(cleanName);
    setTargetExamDate(cleanDate);
    if (!user) {
      markGuestDirty();
    } else {
      await persistUserSettings({
        targetExamName: cleanName,
        targetExamDate: cleanDate,
      });
    }
    showToast(
      cleanName || cleanDate
        ? `Target exam countdown updated${cleanName ? `: ${cleanName}` : ''}!`
        : 'Target exam countdown cleared.',
    );
  };

  const handleToggle3DDepth = async (enabled: boolean) => {
    setEnable3DDepth(enabled);
    await persistUserSettings({ enable3DDepth: enabled });
  };

  const handleToggleKeepScreenAwake = async (enabled: boolean) => {
    setKeepScreenAwake(enabled);
    keepScreenAwakeRef.current = enabled;
    if (!enabled) {
      await releaseScreenWakeLock();
      showToast('Screen Wake-Lock OFF — timer keeps running even if screen locks.');
    } else if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) {
      showToast('Saved preference (Screen Wake-Lock API not supported on this browser).');
    } else if (timerRunningRef.current || breakActiveRef.current) {
      await requestScreenWakeLock();
      showToast('🔋 Keep Screen Awake ON — screen will stay awake while timer runs.');
    } else {
      showToast('🔋 Keep Screen Awake ON — activates when countdown timer runs.');
    }
    await persistUserSettings({ keepScreenAwake: enabled });
  };

  const handleChangeAlarmTune = async (tune: AlarmTuneId) => {
    setAlarmTune(tune);
    await persistUserSettings({ alarmTune: tune });
  };

  const handleChangeBreakAlarmTune = async (tune: AlarmTuneId) => {
    setBreakAlarmTune(tune);
    await persistUserSettings({ breakAlarmTune: tune });
  };

  const handleCommitAlarmVolume = async (vol: number) => {
    const cleanVol = Math.max(0, Math.min(100, Math.round(vol)));
    if (cleanVol > 0) {
      preMuteVolumeRef.current = cleanVol;
    }
    setAlarmVolume(cleanVol);
    await persistUserSettings({ alarmVolume: cleanVol });
  };

  const handleToggleSoundMute = () => {
    if (alarmVolumeRef.current > 0) {
      preMuteVolumeRef.current = alarmVolumeRef.current;
      void handleCommitAlarmVolume(0);
    } else {
      const restored = preMuteVolumeRef.current > 0 ? preMuteVolumeRef.current : 80;
      void handleCommitAlarmVolume(restored);
    }
  };

  const handleToggleNotifTimer = () => {
    if (!notifTimerEnabled) {
      setNotifTimerEnabled(true);
      void requestTimerNotificationPermission().then((granted) => {
        if (granted) {
          showToast('Notification Bar & Media Session timer controls enabled!');
        } else {
          showToast('Media Session lock-screen timer controls ON (browser pop-up permission declined).');
        }
      });
    } else {
      setNotifTimerEnabled(false);
      void clearActiveTimerNotification();
      showToast('Notification Bar timer alerts turned OFF.');
    }
  };

  const handleChangeAmbientSound = async (sound: AmbientFocusSoundId) => {
    setAmbientSound(sound);
    if (sound === 'none') {
      setAmbientEnabled(false);
      await persistUserSettings({ ambientSound: sound, ambientEnabled: false });
    } else {
      await persistUserSettings({ ambientSound: sound });
    }
  };

  const handleToggleAmbientEnabled = async (enabled: boolean) => {
    const nextSound = enabled && ambientSoundRef.current === 'none' ? 'flowing-river' : ambientSoundRef.current;
    if (nextSound !== ambientSoundRef.current) {
      setAmbientSound(nextSound);
    }
    setAmbientEnabled(enabled);
    await persistUserSettings({ ambientEnabled: enabled, ambientSound: nextSound });
  };

  const handleSaveQuickPins = async (nextPins: string[]) => {
    const clean = sanitizeQuickPins(nextPins);
    if (!user) {
      markGuestDirty();
      setPreviewQuickPins(clean);
      return;
    }
    setCloudQuickPins(clean);
    await persistUserSettings({ quickPins: clean });
  };

  const handleSaveCustomEvents = async (nextEvents: CustomCalendarEvent[]) => {
    const clean = normalizeCustomCalendarEvents(nextEvents);
    if (!user) {
      markGuestDirty();
      setPreviewCustomEvents(clean);
      return;
    }
    setCloudCustomEvents(clean);
    await persistUserSettings({ customEvents: clean });
  };

  const handleSaveVaultPinRecord = async (record: VaultPinRecord | null) => {
    saveStoredVaultPinRecord(record);
    if (!user) {
      markGuestDirty();
      setPreviewVaultPin(record);
      return;
    }
    setCloudVaultPin(record);
    await persistUserSettings({ vaultPin: record });
  };

  const getActiveTimerSlotGuard = () => {
    const timerDate = activeTimerDateIsoRef.current;
    const blk =
      activeTimerBlocksRef.current.find((b) => b.id === activeBlockIdRef.current) ??
      activeBlocksRef.current.find((b) => b.id === activeBlockIdRef.current);
    const startMins =
      activeTimerScheduledRangeRef.current?.startMinutes ?? blk?.startMinutes ?? null;
    const endMins =
      activeTimerScheduledRangeRef.current?.endMinutes ?? blk?.endMinutes ?? null;

    if (startMins !== null && endMins !== null) {
      return getSlotStartGuard(timerDate, startMins, endMins, new Date());
    }
    const todayIso = getTodayClampedIso();
    if (isFutureDateIso(timerDate, todayIso)) {
      return getSlotStartGuard(timerDate, 0, 1440, new Date());
    }
    if (timerDate < todayIso) {
      return {
        allowed: false,
        status: 'missed' as const,
        message: "This session's time has already passed.",
      };
    }
    return { allowed: true, status: 'active' as const, message: null };
  };

  const setTimerRunningState = (shouldRun: boolean, overrideSeconds?: number) => {
    if (shouldRun) {
      const timerDate = activeTimerDateIsoRef.current;
      const guard = getActiveTimerSlotGuard();
      if (!activeBlockIdRef.current || !guard.allowed) {
        if (guard.message) {
          showToast(guard.message);
        }
        timerEndTimeRef.current = null;
        setTimerRunning(false);
        saveTimerSnapshot({ timerRunning: false, timerEndTime: null });
        return;
      }
      const secs = Math.max(
        1,
        overrideSeconds !== undefined ? overrideSeconds : timerSecondsLeftRef.current,
      );
      const endMs = Date.now() + secs * 1000;
      timerEndTimeRef.current = endMs;
      setTimerSecondsLeft(secs);
      setTimerRunning(true);
      saveTimerSnapshot({
        dateIso: timerDate,
        timerRunning: true,
        timerSecondsLeft: secs,
        timerEndTime: endMs,
      });
      if (strictFocusEnabledRef.current && !classModeRef.current?.active) {
        enterStrictFocusLock();
      }
    } else {
      const remaining = timerEndTimeRef.current
        ? Math.max(0, Math.ceil((timerEndTimeRef.current - Date.now()) / 1000))
        : timerSecondsLeftRef.current;
      timerEndTimeRef.current = null;
      setTimerSecondsLeft(remaining);
      setTimerRunning(false);
      saveTimerSnapshot({
        timerRunning: false,
        timerSecondsLeft: remaining,
        timerEndTime: null,
      });
    }
  };

  const handleStartBlockTimer = (block: DailyScheduleBlock, slotDateIso?: string) => {
    const targetDateIso = slotDateIso ?? selectedDateRef.current;
    const guard = getSlotStartGuard(
      targetDateIso,
      block.startMinutes,
      block.endMinutes,
      new Date(),
    );
    if (!guard.allowed) {
      if (guard.message) {
        showToast(guard.message);
      }
      return;
    }

    stopAlarmLoop();
    breakEndTimeRef.current = null;
    awayHiddenAtRef.current = null;
    setAwayCheckInState(null);
    setBreakActive(false);
    setBreakFinishedAlert(null);
    const totalSecs = Math.max(60, block.timerMinutes * 60);
    const endMs = Date.now() + totalSecs * 1000;
    timerEndTimeRef.current = endMs;
    const schedRange = {
      startMinutes: block.startMinutes,
      endMinutes: block.endMinutes,
    };
    activeBlockIdRef.current = block.id;
    activeTimerDateIsoRef.current = targetDateIso;
    activeTimerScheduledRangeRef.current = schedRange;
    setActiveBlockId(block.id);
    setActiveTimerDateIso(targetDateIso);
    setActiveTimerScheduledRange(schedRange);
    setTimerTotalSeconds(totalSecs);
    setTimerSecondsLeft(totalSecs);
    setTimerRunning(true);
    saveTimerSnapshot({
      activeBlockId: block.id,
      dateIso: targetDateIso,
      scheduledStartMinutes: block.startMinutes,
      scheduledEndMinutes: block.endMinutes,
      timerTotalSeconds: totalSecs,
      timerSecondsLeft: totalSecs,
      timerEndTime: endMs,
      timerRunning: true,
      breakActive: false,
      breakEndTime: null,
      awayHiddenAt: null,
    });
    if (strictFocusEnabledRef.current && !classModeRef.current?.active) {
      enterStrictFocusLock();
    }
  };

  const handleResetTimer = () => {
    stopAlarmLoop();
    timerEndTimeRef.current = null;
    breakEndTimeRef.current = null;
    awayHiddenAtRef.current = null;
    setAwayCheckInState(null);
    exitStrictFocusLockCleanly();
    setBreakActive(false);
    setBreakFinishedAlert(null);
    setTimerRunning(false);
    setTimerSecondsLeft(timerTotalSeconds);
    saveTimerSnapshot({
      timerRunning: false,
      timerSecondsLeft: timerTotalSeconds,
      timerEndTime: null,
      breakActive: false,
      breakEndTime: null,
      awayHiddenAt: null,
    });
  };

  const handleStartBreak = () => {
    const guard = getActiveTimerSlotGuard();
    if (!activeBlockIdRef.current || !guard.allowed) {
      if (guard.message) {
        showToast(guard.message);
      }
      return;
    }
    stopAlarmLoop();
    setTimerRunningState(false);
    exitStrictFocusLockCleanly();
    const breakEnd = Date.now() + 300 * 1000;
    breakEndTimeRef.current = breakEnd;
    setBreakSecondsLeft(300);
    setBreakActive(true);
    saveTimerSnapshot({
      timerRunning: false,
      breakActive: true,
      breakSecondsLeft: 300,
      breakEndTime: breakEnd,
    });
  };

  const handleEndBreakAndResume = () => {
    stopAlarmLoop();
    breakEndTimeRef.current = null;
    setBreakActive(false);
    setBreakFinishedAlert(null);
    saveTimerSnapshot({ breakActive: false, breakSecondsLeft: 0, breakEndTime: null });
    const guard = getActiveTimerSlotGuard();
    if (activeBlockIdRef.current && guard.allowed) {
      setTimerRunningState(true);
    } else if (activeBlockIdRef.current && guard.message) {
      showToast(guard.message);
    }
  };

  const handleKeepCountingAway = () => {
    awayHiddenAtRef.current = null;
    setAwayCheckInState(null);
    saveTimerSnapshot({ awayHiddenAt: null });
  };

  const handleSubtractAwayTime = () => {
    const awayMs = awayCheckInState?.awayMs ?? 0;
    const awaySecs = Math.max(0, Math.round(awayMs / 1000));
    const currentRem = timerEndTimeRef.current
      ? Math.max(0, Math.ceil((timerEndTimeRef.current - Date.now()) / 1000))
      : timerSecondsLeftRef.current;
    const restoredSecs = Math.min(timerTotalSecondsRef.current, currentRem + awaySecs);
    timerEndTimeRef.current = null;
    awayHiddenAtRef.current = null;
    setTimerRunning(false);
    setTimerSecondsLeft(restoredSecs);
    setAwayCheckInState(null);
    exitStrictFocusLockCleanly();
    saveTimerSnapshot({
      timerRunning: false,
      timerSecondsLeft: restoredSecs,
      timerEndTime: null,
      awayHiddenAt: null,
    });
    showToast(`Paused timer & restored ${Math.round(awaySecs)}s away time.`);
  };

  const handleToggleStrictFocus = (enabled: boolean) => {
    setStrictFocusEnabled(enabled);
    if (enabled) {
      if (timerRunningRef.current && !breakActiveRef.current && !classModeRef.current?.active) {
        enterStrictFocusLock();
      } else {
        showToast('Strict Focus Lock ON — activates automatically when your timer starts.');
      }
    } else {
      exitStrictFocusLockCleanly();
    }
  };

  const startClassMode = (label: string, forceStart = false) => {
    const wasSelfStudyRunning =
      timerRunningRef.current && !breakActiveRef.current;
    if (!wasSelfStudyRunning && !forceStart) return;
    if (classModeRef.current?.active) return;

    if (wasSelfStudyRunning) {
      setTimerRunningState(false);
    }
    exitStrictFocusLockCleanly();
    setClassMode({
      active: true,
      startedAtMs: Date.now(),
      pausedSelfStudy: wasSelfStudyRunning || Boolean(activeBlockIdRef.current),
      label: sanitizePlainText(label, 80) || 'Live / Recorded Class',
    });
  };

  const handleEndClassAndResume = async () => {
    const currentClass = classModeRef.current;
    if (!currentClass) return;
    const elapsedSecs = Math.max(
      0,
      Math.floor((Date.now() - currentClass.startedAtMs) / 1000),
    );
    const loggedMinutes =
      elapsedSecs >= 15 ? Math.max(1, Math.round(elapsedSecs / 60)) : 0;

    setClassMode(null);
    setClassElapsedSeconds(0);

    const logDateIso = isFutureDateIso(selectedDateRef.current)
      ? getTodayClampedIso()
      : selectedDateRef.current;
    if (loggedMinutes > 0) {
      await incrementDailyMetrics(logDateIso, {
        addClassMinutes: loggedMinutes,
      });
    }

    if (
      currentClass.pausedSelfStudy &&
      activeBlockIdRef.current &&
      getActiveTimerSlotGuard().allowed &&
      timerSecondsLeftRef.current > 0
    ) {
      setTimerRunningState(true);
      showToast(
        loggedMinutes > 0
          ? `Logged ${loggedMinutes}m class watch time & resumed self-study!`
          : 'Class over — resumed self-study timer!',
      );
    } else {
      showToast(
        loggedMinutes > 0
          ? `Logged ${loggedMinutes}m class watch time for today!`
          : 'Class Mode ended.',
      );
    }
  };

  const handleToggleBlockComplete = async (block: DailyScheduleBlock) => {
    const currentCompleted = currentDailyLog?.completedBlockIds ?? [];
    const nextCompleted = currentCompleted.includes(block.id)
      ? currentCompleted.filter((id) => id !== block.id)
      : [...currentCompleted, block.id];
    await persistDailyLog(
      selectedDate,
      nextCompleted,
      currentDailyLog?.notes ?? '',
      activeBlocks,
    );
  };

  const handleCompleteActiveBlockNow = async () => {
    const ownerDateIso = activeTimerDateIsoRef.current;
    const blocksForOwnerDate = activeTimerBlocksRef.current;
    const active = blocksForOwnerDate.find((b) => b.id === activeBlockIdRef.current);
    if (!active) return;
    const { status } = evaluateSlotTimeWindow(
      ownerDateIso,
      active.startMinutes,
      active.endMinutes,
      new Date(),
    );
    if (status === 'upcoming') {
      const guard = getSlotStartGuard(ownerDateIso, active.startMinutes, active.endMinutes, new Date());
      if (guard.message) showToast(guard.message);
      return;
    }
    setTimerRunning(false);
    setBreakActive(false);
    setTimerSecondsLeft(0);
    await completeBlockAndTriggerAlarm(active, ownerDateIso, blocksForOwnerDate);
  };

  // --- Flexible Catch-Up / Missed Slot Time Logger ---
  const handleLogCatchUpTime = async (
    block: DailyScheduleBlock,
    minutes: number,
    markCompleted: boolean,
    note?: string,
  ) => {
    const addMins = Math.max(1, Math.min(720, Math.round(minutes)));
    const existingLog = dailyLogsRef.current[selectedDate];
    const currentCompleted = existingLog?.completedBlockIds ?? [];
    const nextCompleted =
      markCompleted && !currentCompleted.includes(block.id)
        ? [...currentCompleted, block.id]
        : currentCompleted;
    const validIds = Array.from(new Set(nextCompleted)).slice(0, 30);

    const blocksForDate = activeBlocks;
    const totalBlocks = Math.min(30, blocksForDate.length);
    const completedBlocks = blocksForDate.filter((b) => validIds.includes(b.id));
    const completedCount = Math.min(30, completedBlocks.length);
    const totalScheduledMinutes = Math.min(
      1440,
      blocksForDate.reduce((s, b) => s + b.timerMinutes, 0),
    );
    const nextCatchUpMinutes = Math.min(1440, (existingLog?.catchUpMinutes ?? 0) + addMins);
    const completedMinutes = Math.min(
      1440,
      completedBlocks.reduce((s, b) => s + b.timerMinutes, 0) + nextCatchUpMinutes,
    );
    const scorePercent =
      totalBlocks > 0 ? Math.round((completedCount / totalBlocks) * 100) : 0;

    const noteLine = `[Catch-Up ${block.subjectName} +${addMins}m${
      note ? `: ${sanitizePlainText(note, 100)}` : ''
    }]`;
    const baseNotes = existingLog?.notes ?? '';
    const nextNotes = sanitizePlainText(
      baseNotes ? `${baseNotes}\n${noteLine}` : noteLine,
      2000,
    );

    if (!user) {
      markGuestDirty();
      setPreviewDailyLogs((prev) => ({
        ...prev,
        [selectedDate]: {
          id: `preview_${selectedDate}`,
          ownerId: 'preview',
          date: selectedDate,
          notes: nextNotes,
          completedBlockIds: validIds,
          totalBlocks,
          completedCount,
          completedMinutes,
          totalScheduledMinutes,
          scorePercent,
          classMinutes: prev[selectedDate]?.classMinutes ?? 0,
          catchUpMinutes: nextCatchUpMinutes,
          distractionAlerts: prev[selectedDate]?.distractionAlerts ?? 0,
        },
      }));
      showToast(`Logged +${addMins}m catch-up time for ${block.subjectName}!`);
      return;
    }

    const docId = `${user.uid}_${selectedDate}`;
    const logRef = doc(db, 'dailyLogs', docId);
    if (!isAppOnline()) {
      setCloudDailyLogs((prev) => ({
        ...prev,
        [selectedDate]: {
          id: docId,
          ownerId: user.uid,
          date: selectedDate,
          notes: nextNotes,
          completedBlockIds: validIds,
          totalBlocks,
          completedCount,
          completedMinutes,
          totalScheduledMinutes,
          scorePercent,
          classMinutes: prev[selectedDate]?.classMinutes ?? 0,
          catchUpMinutes: nextCatchUpMinutes,
          distractionAlerts: prev[selectedDate]?.distractionAlerts ?? 0,
        },
      }));
    }

    try {
      let existsAlready = Boolean(existingLog);
      if (!existsAlready) {
        const snap = await getDocCacheFirst(logRef);
        existsAlready = Boolean(snap?.exists());
      }
      if (!existsAlready) {
        await commitFirestoreOfflineSafe(
          setDoc(
            logRef,
            {
              ownerId: user.uid,
              date: selectedDate,
              notes: nextNotes,
              completedBlockIds: validIds,
              totalBlocks,
              completedCount,
              completedMinutes,
              totalScheduledMinutes,
              scorePercent,
              classMinutes: 0,
              catchUpMinutes: nextCatchUpMinutes,
              distractionAlerts: 0,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            { merge: true },
          ),
          { onQueuedOffline: () => recordOfflineQueuedChange('both') },
        );
      } else {
        await commitFirestoreOfflineSafe(
          setDoc(
            logRef,
            {
              completedBlockIds: validIds,
              totalBlocks,
              completedCount,
              completedMinutes,
              totalScheduledMinutes,
              scorePercent,
              catchUpMinutes: nextCatchUpMinutes,
              notes: nextNotes,
              updatedAt: serverTimestamp(),
            },
            { merge: true },
          ),
          { onQueuedOffline: () => recordOfflineQueuedChange('both') },
        );
      }
      showToast(`Logged +${addMins}m catch-up time for ${block.subjectName}!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `dailyLogs/${docId}`);
    }
  };

  // --- Paid Batch Syllabus & Revision Progress Handlers ---
  const upsertSyllabusTopic = async (nextTopic: SyllabusTopic) => {
    const cleanTopic: SyllabusTopic = {
      ...nextTopic,
      id: toValidFirestoreId(nextTopic.id, 'syl'),
      title: sanitizePlainText(nextTopic.title, 140) || 'Chapter',
      teacherName:
        sanitizePlainText(nextTopic.teacherName, 100) ||
        SYLLABUS_SUBJECT_META[nextTopic.subject].teacherName,
      classNotes: sanitizePlainText(nextTopic.classNotes, 200),
      revisionCount: Math.max(0, Math.min(999, Math.round(nextTopic.revisionCount))),
      orderIndex: Math.max(0, Math.min(500, Math.round(nextTopic.orderIndex))),
    };

    if (!user) {
      markGuestDirty();
      setPreviewSyllabusProgress((prev) => {
        const idx = prev.findIndex((t) => t.id === cleanTopic.id);
        const stamped = { ...cleanTopic, ownerId: 'preview' };
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = stamped;
          return copy;
        }
        return [...prev, stamped];
      });
      return;
    }

    const topicPath = `users/${user.uid}/syllabusProgress/${cleanTopic.id}`;
    const ref = doc(db, 'users', user.uid, 'syllabusProgress', cleanTopic.id);
    const stamped = { ...cleanTopic, ownerId: user.uid };

    if (!isAppOnline()) {
      setCloudSyllabusProgress((prev) => {
        const idx = prev.findIndex((t) => t.id === cleanTopic.id);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = stamped;
          return copy;
        }
        return [...prev, stamped];
      });
    }

    try {
      let existsAlready = cloudSyllabusProgressRef.current.some(
        (t) => t.id === cleanTopic.id,
      );
      if (!existsAlready) {
        const snap = await getDocCacheFirst(ref);
        existsAlready = Boolean(snap?.exists());
      }
      if (!existsAlready) {
        await commitFirestoreOfflineSafe(
          setDoc(
            ref,
            {
              ownerId: user.uid,
              subject: cleanTopic.subject,
              teacherName: cleanTopic.teacherName,
              title: cleanTopic.title,
              orderIndex: cleanTopic.orderIndex,
              isCustom: cleanTopic.isCustom,
              classCompleted: cleanTopic.classCompleted,
              classNotes: cleanTopic.classNotes,
              revisionCount: cleanTopic.revisionCount,
              lastRevisedDate: cleanTopic.lastRevisedDate,
              completedDate: cleanTopic.completedDate,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            { merge: true },
          ),
          { onQueuedOffline: () => recordOfflineQueuedChange('both') },
        );
      } else {
        await commitFirestoreOfflineSafe(
          setDoc(
            ref,
            {
              title: cleanTopic.title,
              classCompleted: cleanTopic.classCompleted,
              classNotes: cleanTopic.classNotes,
              revisionCount: cleanTopic.revisionCount,
              lastRevisedDate: cleanTopic.lastRevisedDate,
              completedDate: cleanTopic.completedDate,
              updatedAt: serverTimestamp(),
            },
            { merge: true },
          ),
          { onQueuedOffline: () => recordOfflineQueuedChange('both') },
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, topicPath);
    }
  };

  const handleToggleSyllabusCompleted = async (topic: SyllabusTopic) => {
    const nextDone = !topic.classCompleted;
    await upsertSyllabusTopic({
      ...topic,
      classCompleted: nextDone,
      completedDate: nextDone ? topic.completedDate || todayIsoForRevision : '',
    });
    showToast(
      nextDone
        ? `Marked "${topic.title}" class completed!`
        : `Unmarked "${topic.title}".`,
    );
  };

  const handleUpdateSyllabusNotes = async (topic: SyllabusTopic, notes: string) => {
    const cleaned = sanitizePlainText(notes, 200);
    await upsertSyllabusTopic({
      ...topic,
      classNotes: cleaned,
    });
  };

  const handleIncrementSyllabusRevision = async (topic: SyllabusTopic) => {
    const nextCount = Math.min(999, topic.revisionCount + 1);
    await upsertSyllabusTopic({
      ...topic,
      classCompleted: true,
      completedDate: topic.completedDate || todayIsoForRevision,
      revisionCount: nextCount,
      lastRevisedDate: todayIsoForRevision,
    });
    showToast(`${topic.title} revised (${nextCount}x)!`);
  };

  const handleDecrementSyllabusRevision = async (topic: SyllabusTopic) => {
    const nextCount = Math.max(0, topic.revisionCount - 1);
    await upsertSyllabusTopic({
      ...topic,
      revisionCount: nextCount,
      lastRevisedDate: nextCount === 0 ? '' : topic.lastRevisedDate,
    });
  };

  const handleAddCustomSyllabusTopic = async (
    subject: SyllabusSubjectId,
    title: string,
    notes: string,
  ) => {
    const countInSubject = syllabusTopics.filter((t) => t.subject === subject).length;
    const newTopic: SyllabusTopic = {
      id: toValidFirestoreId(`syl_custom_${Date.now()}`, 'syl'),
      ownerId: user?.uid ?? 'preview',
      subject,
      teacherName: SYLLABUS_SUBJECT_META[subject].teacherName,
      title: sanitizePlainText(title, 140),
      orderIndex: Math.min(500, 100 + countInSubject + 1),
      isCustom: true,
      classCompleted: false,
      classNotes: sanitizePlainText(notes, 200),
      revisionCount: 0,
      lastRevisedDate: '',
      completedDate: '',
    };
    await upsertSyllabusTopic(newTopic);
    showToast(`Added custom topic "${newTopic.title}"!`);
  };

  const handleDeleteCustomSyllabusTopic = async (topic: SyllabusTopic) => {
    if (!topic.isCustom) return;
    if (!user) {
      markGuestDirty();
      setPreviewSyllabusProgress((prev) => prev.filter((t) => t.id !== topic.id));
      showToast(`Deleted "${topic.title}".`);
      return;
    }
    const topicPath = `users/${user.uid}/syllabusProgress/${topic.id}`;
    if (!isAppOnline()) {
      setCloudSyllabusProgress((prev) => prev.filter((t) => t.id !== topic.id));
    }
    try {
      await commitFirestoreOfflineSafe(
        deleteDoc(doc(db, 'users', user.uid, 'syllabusProgress', topic.id)),
        { onQueuedOffline: () => recordOfflineQueuedChange('both') },
      );
      showToast(`Deleted "${topic.title}".`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, topicPath);
    }
  };

  // Build unified non-destructive backup payload (used for Drive auto-sync, JSON export & JioCloud share)
  const buildBackupPayload = (): Record<string, unknown> => {
    const activeUser = userRef.current;
    const logsSnapshot = dailyLogsRef.current;
    const templatesSnapshot = dayTemplatesRef.current;
    const mocksSnapshot = mockTestsRef.current;
    const notesByDate: Record<string, string> = {};
    for (const [dateKey, log] of Object.entries(logsSnapshot)) {
      if (log.notes.trim().length > 0) {
        notesByDate[dateKey] = log.notes;
      }
    }

    return {
      schemaVersion: 3,
      exportedAt: new Date().toISOString(),
      app: 'PrepSchedule',
      account: activeUser
        ? {
            uid: activeUser.uid,
            displayName: activeUser.displayName,
            email: activeUser.email,
          }
        : 'local-preview',
      settings: {
        theme: appThemeRef.current,
        quickPins: quickPinsRef.current,
        customEvents: customEventsRef.current,
        vaultPin: vaultPinRecordRef.current,
        alarmTune: alarmTuneRef.current,
        breakAlarmTune: breakAlarmTuneRef.current,
        alarmVolume: alarmVolumeRef.current,
        enable3DDepth: enable3DDepthRef.current,
        keepScreenAwake: keepScreenAwakeRef.current,
        ambientSound: ambientSoundRef.current,
        ambientEnabled: ambientEnabledRef.current,
        targetExamName: targetExamNameRef.current,
        targetExamDate: targetExamDateRef.current,
      },
      theme: appThemeRef.current,
      quickPins: quickPinsRef.current,
      customEvents: customEventsRef.current,
      vaultPin: vaultPinRecordRef.current,
      alarmTune: alarmTuneRef.current,
      breakAlarmTune: breakAlarmTuneRef.current,
      alarmVolume: alarmVolumeRef.current,
      enable3DDepth: enable3DDepthRef.current,
      keepScreenAwake: keepScreenAwakeRef.current,
      ambientSound: ambientSoundRef.current,
      ambientEnabled: ambientEnabledRef.current,
      targetExamName: targetExamNameRef.current,
      targetExamDate: targetExamDateRef.current,
      streaks: {
        currentStreak: computeStudyStreak(logsSnapshot),
        minimumScorePercent: 70,
      },
      studyStreak: computeStudyStreak(logsSnapshot),
      schedules: templatesSnapshot,
      dayTemplates: templatesSnapshot,
      dailyLogs: logsSnapshot,
      notes: notesByDate,
      mockTests: mocksSnapshot,
      subjects: subjectsRef.current,
      sessions: sessionsRef.current,
      tasks: tasksRef.current,
      vaultFolders: vaultFoldersRef.current,
      vaultFiles: vaultFilesRef.current,
      syllabusProgress: syllabusProgressRef.current,
    };
  };

  const buildSealedBackupPayload = async (): Promise<Record<string, unknown>> => {
    const base = buildBackupPayload();
    try {
      const securityMeta = await buildSealedBackupMetadata(
        base,
        (base.account as Record<string, unknown> | string) ?? 'local-preview',
      );
      return {
        ...base,
        securityMeta,
      };
    } catch {
      return base;
    }
  };

  // Export Full Backup (.json) with SHA-256 integrity seal
  const handleDownloadBackup = () => {
    void (async () => {
      const sealed = await buildSealedBackupPayload();
      const json = JSON.stringify(sealed, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `prepschedule-backup-${selectedDate}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Full encrypted-sealed PrepSchedule backup (.json) exported!');
    })();
  };

  // Export CSV Study Report (Daily Logs, Mock Tests, Active Schedule & Batch Syllabus)
  const handleDownloadCsvReport = () => {
    const csvEscape = (raw: unknown): string => {
      const str = String(raw ?? '').replace(/\r?\n/g, ' ');
      const formulaSafe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
      return `"${formulaSafe.replace(/"/g, '""')}"`;
    };

    const rows: string[] = [];
    rows.push(['Section', 'Date / ID', 'Title / Subject', 'Metric / Score', 'Minutes / Count', 'Notes / Status'].map(csvEscape).join(','));

    const sortedLogs = Object.values(dailyLogsRef.current).sort((a, b) =>
      b.date.localeCompare(a.date),
    );
    for (const log of sortedLogs) {
      rows.push(
        [
          'Daily Study Log',
          log.date,
          `${log.completedCount}/${log.totalBlocks} blocks completed`,
          `${log.scorePercent}%`,
          `${log.completedMinutes} mins (${log.catchUpMinutes ?? 0}m catch-up, ${log.classMinutes ?? 0}m class)`,
          log.notes,
        ]
          .map(csvEscape)
          .join(','),
      );
    }

    const sortedMocks = Object.values(mockTestsRef.current)
      .filter((m) => m.enabled)
      .sort((a, b) => b.date.localeCompare(a.date));
    for (const mock of sortedMocks) {
      rows.push(
        [
          'Mock Test',
          mock.date,
          mock.examName || 'Mock Test',
          `${mock.marksScored}/${mock.totalMarks} (${mock.percentage}%)`,
          `${mock.timeTakenMinutes} mins`,
          mock.weakTopics,
        ]
          .map(csvEscape)
          .join(','),
      );
    }

    for (const blk of activeBlocksRef.current) {
      rows.push(
        [
          'Schedule Block',
          selectedDateRef.current,
          blk.subjectName,
          `${formatTime12h(blk.startMinutes)} - ${formatTime12h(blk.endMinutes)}`,
          `${blk.timerMinutes} mins`,
          blk.note,
        ]
          .map(csvEscape)
          .join(','),
      );
    }

    for (const topic of syllabusProgressRef.current) {
      if (!topic.classCompleted && topic.revisionCount === 0 && !topic.classNotes) continue;
      rows.push(
        [
          'Batch Syllabus',
          topic.lastRevisedDate || topic.completedDate || '-',
          `${topic.subject.toUpperCase()} - ${topic.title}`,
          topic.classCompleted ? 'Class Completed' : 'Pending Class',
          `${topic.revisionCount}x revised`,
          topic.classNotes,
        ]
          .map(csvEscape)
          .join(','),
      );
    }

    const csvContent = `\uFEFF${rows.join('\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prepschedule-report-${selectedDateRef.current}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Study report (.csv) exported!');
  };

  // Secondary Optional Export (For JioCloud / Phone Storage via native Share or fallback download)
  const handleExportExtraCopy = async () => {
    const sealed = await buildSealedBackupPayload();
    const json = JSON.stringify(sealed, null, 2);
    const fileName = `prepschedule-backup-${selectedDate}.json`;

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        const file = new File([json], fileName, { type: 'application/json' });
        const canShareFiles =
          typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
        if (canShareFiles) {
          await navigator.share({
            title: 'PrepSchedule Backup',
            text: 'Save an extra backup copy to JioCloud or your phone storage.',
            files: [file],
          });
          showToast('Extra backup copy ready to save to JioCloud / Phone!');
          return;
        }
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
    }

    handleDownloadBackup();
  };

  // Non-destructive merge helper shared by JSON file restore, Guest-to-Cloud sync, and Google Drive auto-restore
  const mergeBackupPayload = async (
    parsed: Record<string, unknown>,
    options?: { silent?: boolean },
  ): Promise<{ restoredCount: number; validFormat: boolean }> => {
    const integrity = await verifyBackupMetadataIntegrity(parsed);
    if (!integrity.valid) {
      if (!options?.silent) {
        showToast('Backup integrity verification failed (file may be modified or corrupted).');
      }
      return { restoredCount: 0, validFormat: false };
    }

    const hasKnownSection =
      'dayTemplates' in parsed ||
      'schedules' in parsed ||
      'dailyLogs' in parsed ||
      'logs' in parsed ||
      'mockTests' in parsed ||
      'notes' in parsed ||
      'subjects' in parsed ||
      'sessions' in parsed ||
      'tasks' in parsed ||
      'vaultFolders' in parsed ||
      'vaultFiles' in parsed ||
      'syllabusProgress' in parsed ||
      'settings' in parsed ||
      'theme' in parsed ||
      'quickPins' in parsed ||
      'customEvents' in parsed;

    if (!hasKnownSection) {
      if (!options?.silent) {
        showToast('Backup file does not contain PrepSchedule data.');
      }
      return { restoredCount: 0, validFormat: false };
    }

    const activeUser = userRef.current;
    const targetOwnerId = activeUser ? activeUser.uid : 'preview';

    // 1. Parse settings (theme + 3D depth + alarm tunes + ambient sound + volume + quickPins + customEvents + vaultPin)
    const settingsObj =
      parsed.settings && typeof parsed.settings === 'object'
        ? (parsed.settings as Record<string, unknown>)
        : null;
    const rawTheme = settingsObj?.theme ?? parsed.theme;
    const importedTheme = isValidAppThemeId(rawTheme) ? rawTheme : null;
    const raw3D = settingsObj?.enable3DDepth ?? parsed.enable3DDepth;
    const imported3DDepth = typeof raw3D === 'boolean' ? raw3D : null;
    const rawWakeLock = settingsObj?.keepScreenAwake ?? parsed.keepScreenAwake;
    const importedKeepScreenAwake = typeof rawWakeLock === 'boolean' ? rawWakeLock : null;
    const rawAlarmTune = settingsObj?.alarmTune ?? parsed.alarmTune;
    const importedAlarmTune = isValidAlarmTuneId(rawAlarmTune) ? rawAlarmTune : null;
    const rawBreakTune = settingsObj?.breakAlarmTune ?? parsed.breakAlarmTune;
    const importedBreakTune = isValidAlarmTuneId(rawBreakTune) ? rawBreakTune : null;
    const rawAmbientSound = settingsObj?.ambientSound ?? parsed.ambientSound;
    const importedAmbientSound = isValidAmbientFocusSoundId(rawAmbientSound)
      ? rawAmbientSound
      : null;
    const rawAmbientEnabled = settingsObj?.ambientEnabled ?? parsed.ambientEnabled;
    const importedAmbientEnabled =
      typeof rawAmbientEnabled === 'boolean' ? rawAmbientEnabled : null;
    const rawVolume = settingsObj?.alarmVolume ?? parsed.alarmVolume;
    const importedVolume =
      typeof rawVolume === 'number' && Number.isFinite(rawVolume)
        ? Math.max(0, Math.min(100, Math.round(rawVolume)))
        : null;
    const rawPins = settingsObj?.quickPins ?? parsed.quickPins;
    const importedPins = Array.isArray(rawPins)
      ? sanitizeQuickPins(rawPins.filter((p): p is string => typeof p === 'string'))
      : [];
    const importedCustomEvents = normalizeCustomCalendarEvents(
      settingsObj?.customEvents ?? parsed.customEvents,
    );
    const importedVaultPin = normalizeVaultPinValue(
      settingsObj?.vaultPin ?? parsed.vaultPin,
    );
    const rawExamName = settingsObj?.targetExamName ?? parsed.targetExamName;
    const importedTargetExamName =
      typeof rawExamName === 'string' ? sanitizeTargetExamName(rawExamName) : null;
    const rawExamDate = settingsObj?.targetExamDate ?? parsed.targetExamDate;
    const importedTargetExamDate =
      typeof rawExamDate === 'string' ? sanitizeTargetExamDate(rawExamDate) : null;

    // 2. Parse schedules / dayTemplates
    const importedTemplates: Record<string, DayTemplate> = {};
    const rawTemplatesSource = parsed.dayTemplates ?? parsed.schedules;
    if (Array.isArray(rawTemplatesSource)) {
      rawTemplatesSource.forEach((item, idx) => {
        const tpl = normalizeDayTemplate(`tpl_${idx}`, item, targetOwnerId);
        if (tpl) importedTemplates[tpl.dateKey] = tpl;
      });
    } else if (rawTemplatesSource && typeof rawTemplatesSource === 'object') {
      for (const [key, val] of Object.entries(rawTemplatesSource as Record<string, unknown>)) {
        const tpl = normalizeDayTemplate(key, val, targetOwnerId, key);
        if (tpl) importedTemplates[tpl.dateKey] = tpl;
      }
    }

    // 3. Parse dailyLogs + standalone notes map
    const importedLogs: Record<string, DailyLog> = {};
    const rawLogsSource = parsed.dailyLogs ?? parsed.logs;
    if (Array.isArray(rawLogsSource)) {
      rawLogsSource.forEach((item, idx) => {
        const log = normalizeDailyLog(`log_${idx}`, item, targetOwnerId);
        if (log) importedLogs[log.date] = log;
      });
    } else if (rawLogsSource && typeof rawLogsSource === 'object') {
      for (const [key, val] of Object.entries(rawLogsSource as Record<string, unknown>)) {
        const log = normalizeDailyLog(key, val, targetOwnerId, key);
        if (log) importedLogs[log.date] = log;
      }
    }
    if (parsed.notes && typeof parsed.notes === 'object' && !Array.isArray(parsed.notes)) {
      for (const [dateKey, noteVal] of Object.entries(parsed.notes as Record<string, unknown>)) {
        if (typeof noteVal !== 'string' || !noteVal.trim()) continue;
        const existing = importedLogs[dateKey];
        if (existing) {
          if (!existing.notes.trim()) {
            existing.notes = noteVal.slice(0, 2000);
          }
        } else {
          const synthetic = normalizeDailyLog(
            dateKey,
            { date: dateKey, notes: noteVal, completedBlockIds: [] },
            targetOwnerId,
            dateKey,
          );
          if (synthetic) importedLogs[synthetic.date] = synthetic;
        }
      }
    }

    // 4. Parse mockTests
    const importedMocks: Record<string, MockTestLog> = {};
    if (Array.isArray(parsed.mockTests)) {
      parsed.mockTests.forEach((item, idx) => {
        const mock = normalizeMockTestLog(`mock_${idx}`, item, targetOwnerId);
        if (mock) importedMocks[mock.date] = mock;
      });
    } else if (parsed.mockTests && typeof parsed.mockTests === 'object') {
      for (const [key, val] of Object.entries(parsed.mockTests as Record<string, unknown>)) {
        const mock = normalizeMockTestLog(key, val, targetOwnerId, key);
        if (mock) importedMocks[mock.date] = mock;
      }
    }

    // 5. Parse subjects, sessions, tasks, vault folders & files
    const parseCollectionArray = <T,>(
      src: unknown,
      normalizer: (id: string, item: unknown, owner: string) => T | null,
      prefix: string,
    ): T[] => {
      const items: T[] = [];
      if (Array.isArray(src)) {
        src.forEach((val, idx) => {
          const normalized = normalizer(`${prefix}_${idx}`, val, targetOwnerId);
          if (normalized) items.push(normalized);
        });
      } else if (src && typeof src === 'object') {
        for (const [key, val] of Object.entries(src as Record<string, unknown>)) {
          const normalized = normalizer(key, val, targetOwnerId);
          if (normalized) items.push(normalized);
        }
      }
      return items;
    };

    const importedSubjects = parseCollectionArray(parsed.subjects, normalizeSubject, 'sub');
    const importedSessions = parseCollectionArray(parsed.sessions, normalizeStudySession, 'sess');
    const importedTasks = parseCollectionArray(parsed.tasks, normalizeStudyTask, 'task');
    const importedVaultFolders = parseCollectionArray(parsed.vaultFolders, normalizeVaultFolder, 'folder');
    const importedVaultFiles = parseCollectionArray(parsed.vaultFiles, normalizeVaultFile, 'vfile');
    const importedSyllabusProgress = parseCollectionArray(
      parsed.syllabusProgress,
      normalizeSyllabusTopic,
      'syl',
    );

    const mergeTemplateBlocks = (
      existingBlocks: DailyScheduleBlock[] | undefined,
      restoredBlocks: DailyScheduleBlock[],
    ): DailyScheduleBlock[] => {
      if (!existingBlocks || existingBlocks.length === 0) {
        return sanitizeDailyBlocks(restoredBlocks);
      }
      const byId = new Map<string, DailyScheduleBlock>();
      for (const blk of existingBlocks) byId.set(blk.id, blk);
      for (const blk of restoredBlocks) {
        if (!byId.has(blk.id)) {
          byId.set(blk.id, blk);
        }
      }
      return sanitizeDailyBlocks(Array.from(byId.values()));
    };

    const mergeDailyLogRecord = (
      existing: DailyLog | undefined,
      restored: DailyLog,
      blocksForDate: DailyScheduleBlock[],
    ): Omit<DailyLog, 'id' | 'ownerId'> => {
      const mergedIds = Array.from(
        new Set([...(existing?.completedBlockIds ?? []), ...restored.completedBlockIds]),
      ).slice(0, 30);

      let mergedNotes = existing?.notes ?? '';
      const restoredNotes = restored.notes.trim();
      if (!mergedNotes.trim() && restoredNotes) {
        mergedNotes = restored.notes;
      } else if (
        mergedNotes.trim() &&
        restoredNotes &&
        !mergedNotes.includes(restoredNotes)
      ) {
        mergedNotes = `${mergedNotes}\n${restoredNotes}`.slice(0, 2000);
      }

      const effectiveBlocks = blocksForDate.length > 0 ? blocksForDate : DEFAULT_DAILY_SCHEDULE;
      const totalBlocks = Math.max(
        mergedIds.length,
        Math.min(30, effectiveBlocks.length),
      );
      const matchedBlocks = effectiveBlocks.filter((b) => mergedIds.includes(b.id));
      const completedCount = Math.min(30, Math.max(matchedBlocks.length, mergedIds.length));
      const totalScheduledMinutes = Math.min(
        1440,
        Math.max(
          existing?.totalScheduledMinutes ?? 0,
          effectiveBlocks.reduce((sum, b) => sum + b.timerMinutes, 0),
        ),
      );
      const catchUpMinutes = Math.min(
        1440,
        Math.max(existing?.catchUpMinutes ?? 0, restored.catchUpMinutes ?? 0),
      );
      const completedMinutes = Math.min(
        1440,
        Math.max(
          existing?.completedMinutes ?? 0,
          matchedBlocks.reduce((sum, b) => sum + b.timerMinutes, 0) + catchUpMinutes,
        ),
      );
      const scorePercent =
        totalBlocks > 0
          ? Math.min(100, Math.round((completedCount / totalBlocks) * 100))
          : Math.max(existing?.scorePercent ?? 0, restored.scorePercent);

      return {
        date: restored.date,
        notes: mergedNotes.slice(0, 2000),
        completedBlockIds: mergedIds,
        totalBlocks,
        completedCount,
        completedMinutes,
        totalScheduledMinutes,
        scorePercent,
        classMinutes: Math.min(
          1440,
          Math.max(existing?.classMinutes ?? 0, restored.classMinutes ?? 0),
        ),
        catchUpMinutes,
        distractionAlerts: Math.min(
          500,
          Math.max(existing?.distractionAlerts ?? 0, restored.distractionAlerts ?? 0),
        ),
      };
    };

    let restoredCount = 0;

    // Signed-out preview restore (non-destructive merge)
    if (!activeUser) {
      if (importedTheme) setAppTheme(importedTheme);
      if (imported3DDepth !== null) setEnable3DDepth(imported3DDepth);
      if (importedKeepScreenAwake !== null) setKeepScreenAwake(importedKeepScreenAwake);
      if (importedAlarmTune) setAlarmTune(importedAlarmTune);
      if (importedBreakTune) setBreakAlarmTune(importedBreakTune);
      if (importedAmbientSound) setAmbientSound(importedAmbientSound);
      if (importedAmbientEnabled !== null) setAmbientEnabled(importedAmbientEnabled);
      if (importedVolume !== null) setAlarmVolume(importedVolume);
      if (importedTargetExamName) setTargetExamName(importedTargetExamName);
      if (importedTargetExamDate) setTargetExamDate(importedTargetExamDate);
      if (importedPins.length > 0) {
        setPreviewQuickPins((prev) =>
          sanitizeQuickPins(Array.from(new Set([...prev, ...importedPins]))),
        );
        restoredCount += importedPins.length;
      }
      if (importedCustomEvents.length > 0) {
        setPreviewCustomEvents((prev) => {
          const byId = new Map(prev.map((e) => [e.id, e]));
          for (const ev of importedCustomEvents) {
            if (!byId.has(ev.id)) byId.set(ev.id, ev);
          }
          return normalizeCustomCalendarEvents(Array.from(byId.values()));
        });
        restoredCount += importedCustomEvents.length;
      }
      if (importedVaultPin && !vaultPinRecordRef.current) {
        setPreviewVaultPin(importedVaultPin);
        saveStoredVaultPinRecord(importedVaultPin);
        restoredCount += 1;
      }

      const nextPreviewTemplates: Record<string, DayTemplate> = { ...dayTemplatesRef.current };
      for (const [dateKey, tpl] of Object.entries(importedTemplates)) {
        nextPreviewTemplates[dateKey] = {
          id: `preview_${dateKey}`,
          ownerId: 'preview',
          dateKey,
          blocks: mergeTemplateBlocks(nextPreviewTemplates[dateKey]?.blocks, tpl.blocks),
        };
        restoredCount += 1;
      }
      setPreviewDayTemplates(nextPreviewTemplates);

      setPreviewDailyLogs((prev) => {
        const next = { ...prev };
        for (const [dateKey, log] of Object.entries(importedLogs)) {
          const blocksForDate =
            nextPreviewTemplates[dateKey]?.blocks ??
            nextPreviewTemplates['default']?.blocks ??
            DEFAULT_DAILY_SCHEDULE;
          next[dateKey] = {
            id: `preview_${dateKey}`,
            ownerId: 'preview',
            ...mergeDailyLogRecord(next[dateKey], log, blocksForDate),
          };
          restoredCount += 1;
        }
        return next;
      });

      setPreviewMockTests((prev) => {
        const next = { ...prev };
        for (const [dateKey, mock] of Object.entries(importedMocks)) {
          const cur = next[dateKey];
          if (!cur || (!cur.enabled && mock.enabled)) {
            next[dateKey] = { ...mock, id: `preview_mock_${dateKey}`, ownerId: 'preview' };
          } else if (!cur.weakTopics && mock.weakTopics) {
            next[dateKey] = { ...cur, weakTopics: mock.weakTopics };
          }
          restoredCount += 1;
        }
        return next;
      });

      if (importedSubjects.length > 0) {
        setPreviewSubjects((prev) => {
          const byId = new Map(prev.map((s) => [s.id, s]));
          for (const sub of importedSubjects) {
            if (!byId.has(sub.id)) byId.set(sub.id, { ...sub, ownerId: 'preview' });
          }
          return Array.from(byId.values());
        });
        restoredCount += importedSubjects.length;
      }
      if (importedSessions.length > 0) {
        setPreviewSessions((prev) => {
          const byId = new Map(prev.map((s) => [s.id, s]));
          for (const sess of importedSessions) {
            if (!byId.has(sess.id)) byId.set(sess.id, { ...sess, ownerId: 'preview' });
          }
          return Array.from(byId.values());
        });
        restoredCount += importedSessions.length;
      }
      if (importedTasks.length > 0) {
        setPreviewTasks((prev) => {
          const byId = new Map(prev.map((t) => [t.id, t]));
          for (const task of importedTasks) {
            if (!byId.has(task.id)) byId.set(task.id, { ...task, ownerId: 'preview' });
          }
          return Array.from(byId.values());
        });
        restoredCount += importedTasks.length;
      }
      if (importedVaultFolders.length > 0) {
        setPreviewVaultFolders((prev) => {
          const byId = new Map(prev.map((f) => [f.id, f]));
          for (const f of importedVaultFolders) {
            if (!byId.has(f.id)) byId.set(f.id, { ...f, ownerId: 'preview' });
          }
          return Array.from(byId.values());
        });
        restoredCount += importedVaultFolders.length;
      }
      if (importedVaultFiles.length > 0) {
        setPreviewVaultFiles((prev) => {
          const byId = new Map(prev.map((f) => [f.id, f]));
          for (const vf of importedVaultFiles) {
            if (!byId.has(vf.id)) byId.set(vf.id, { ...vf, ownerId: 'preview' });
          }
          return Array.from(byId.values());
        });
        restoredCount += importedVaultFiles.length;
      }
      if (importedSyllabusProgress.length > 0) {
        setPreviewSyllabusProgress((prev) => {
          const byId = new Map(prev.map((t) => [t.id, t]));
          for (const item of importedSyllabusProgress) {
            const cur = byId.get(item.id);
            if (!cur) {
              byId.set(item.id, { ...item, ownerId: 'preview' });
            } else {
              byId.set(item.id, {
                ...cur,
                title: item.title || cur.title,
                classCompleted: cur.classCompleted || item.classCompleted,
                classNotes: cur.classNotes || item.classNotes,
                revisionCount: Math.max(cur.revisionCount, item.revisionCount),
                lastRevisedDate:
                  item.lastRevisedDate > cur.lastRevisedDate
                    ? item.lastRevisedDate
                    : cur.lastRevisedDate,
                completedDate: cur.completedDate || item.completedDate,
              });
            }
          }
          return mergeSyllabusWithStarters(Array.from(byId.values()), 'preview');
        });
        restoredCount += importedSyllabusProgress.length;
      }

      if (!options?.silent) {
        showToast(`Restored & merged ${restoredCount} records locally.`);
      }
      return { restoredCount, validFormat: true };
    }

    // Signed-in Firestore non-destructive merge restore
    const mergedPins = sanitizeQuickPins(
      Array.from(new Set([...quickPinsRef.current, ...importedPins])),
    );
    const mergedCustomEvents = (() => {
      const byId = new Map(customEventsRef.current.map((e) => [e.id, e]));
      for (const ev of importedCustomEvents) {
        if (!byId.has(ev.id)) byId.set(ev.id, ev);
      }
      return normalizeCustomCalendarEvents(Array.from(byId.values()));
    })();
    const shouldRestorePin = Boolean(importedVaultPin && !vaultPinRecordRef.current);
    const nextTheme = importedTheme ?? appThemeRef.current;
    const next3D = imported3DDepth ?? enable3DDepthRef.current;
    const nextKeepScreenAwake = importedKeepScreenAwake ?? keepScreenAwakeRef.current;
    const nextAlarmTune = importedAlarmTune ?? alarmTuneRef.current;
    const nextBreakTune = importedBreakTune ?? breakAlarmTuneRef.current;
    const nextAmbientSound = importedAmbientSound ?? ambientSoundRef.current;
    const nextAmbientEnabled = importedAmbientEnabled ?? ambientEnabledRef.current;
    const nextVol = importedVolume ?? alarmVolumeRef.current;
    const nextExamName = importedTargetExamName || targetExamNameRef.current;
    const nextExamDate = importedTargetExamDate || targetExamDateRef.current;

    if (importedTheme) setAppTheme(importedTheme);
    if (imported3DDepth !== null) setEnable3DDepth(imported3DDepth);
    if (importedKeepScreenAwake !== null) setKeepScreenAwake(importedKeepScreenAwake);
    if (importedAlarmTune) setAlarmTune(importedAlarmTune);
    if (importedBreakTune) setBreakAlarmTune(importedBreakTune);
    if (importedAmbientSound) setAmbientSound(importedAmbientSound);
    if (importedAmbientEnabled !== null) setAmbientEnabled(importedAmbientEnabled);
    if (importedVolume !== null) setAlarmVolume(importedVolume);
    if (importedTargetExamName) setTargetExamName(importedTargetExamName);
    if (importedTargetExamDate) setTargetExamDate(importedTargetExamDate);

    if (
      importedTheme ||
      imported3DDepth !== null ||
      importedKeepScreenAwake !== null ||
      importedAlarmTune ||
      importedBreakTune ||
      importedAmbientSound ||
      importedAmbientEnabled !== null ||
      importedVolume !== null ||
      Boolean(importedTargetExamName) ||
      Boolean(importedTargetExamDate) ||
      importedPins.length > 0 ||
      importedCustomEvents.length > 0 ||
      shouldRestorePin
    ) {
      setCloudQuickPins(mergedPins);
      if (importedCustomEvents.length > 0) {
        setCloudCustomEvents(mergedCustomEvents);
      }
      if (shouldRestorePin && importedVaultPin) {
        setCloudVaultPin(importedVaultPin);
        saveStoredVaultPinRecord(importedVaultPin);
      }
      await persistUserSettings({
        theme: nextTheme,
        quickPins: mergedPins,
        alarmTune: nextAlarmTune,
        breakAlarmTune: nextBreakTune,
        ambientSound: nextAmbientSound,
        ambientEnabled: nextAmbientEnabled,
        alarmVolume: nextVol,
        enable3DDepth: next3D,
        keepScreenAwake: nextKeepScreenAwake,
        targetExamName: nextExamName,
        targetExamDate: nextExamDate,
        ...(importedCustomEvents.length > 0 ? { customEvents: mergedCustomEvents } : {}),
        ...(shouldRestorePin && importedVaultPin ? { vaultPin: importedVaultPin } : {}),
      });
      restoredCount += 1;
    }

    type BatchOp = {
      ref: ReturnType<typeof doc>;
      data: Record<string, unknown>;
    };

    const commitChunkedOps = async (ops: BatchOp[]) => {
      for (let i = 0; i < ops.length; i += 400) {
        const chunk = ops.slice(i, i + 400);
        const batch = writeBatch(db);
        for (const op of chunk) {
          batch.set(op.ref, op.data, { merge: true });
        }
        await commitFirestoreOfflineSafe(batch.commit(), {
          onQueuedOffline: () => recordOfflineQueuedChange('both'),
        });
      }
    };

    // Subjects first (so sessions/tasks satisfy subjectOwnedByCallerAfter rules)
    const uidPrefix = activeUser.uid.slice(0, 16);
    const subjectIdMap = new Map<string, string>();
    const availableSubjectIds = new Set<string>(cloudSubjectsRef.current.map((s) => s.id));
    const subjectOps: BatchOp[] = [];

    for (let i = 0; i < importedSubjects.length; i += 1) {
      const sub = importedSubjects[i];
      const canReuseId = sub.ownerId === activeUser.uid && /^[a-zA-Z0-9_\-]+$/.test(sub.id);
      const targetId = canReuseId
        ? sub.id.slice(0, 128)
        : toValidFirestoreId(`${uidPrefix}_${sub.id}`, 'sub', i);
      subjectIdMap.set(sub.id, targetId);
      availableSubjectIds.add(targetId);

      const ref = doc(db, 'subjects', targetId);
      const snap = await getDocCacheFirst(ref);
      const cleanSub = sanitizeSubjectInput(sub);
      subjectOps.push({
        ref,
        data: snap?.exists()
          ? {
              ...cleanSub,
              updatedAt: serverTimestamp(),
            }
          : {
              ownerId: activeUser.uid,
              ...cleanSub,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
      });
      restoredCount += 1;
    }
    if (subjectOps.length > 0) {
      await commitChunkedOps(subjectOps);
    }

    // DayTemplates, DailyLogs, MockTests, Sessions, Tasks
    const mergedTemplatesSnapshot: Record<string, DayTemplate> = { ...cloudDayTemplatesRef.current };
    const mainOps: BatchOp[] = [];

    for (const [dateKey, tpl] of Object.entries(importedTemplates)) {
      const docId = `${activeUser.uid}_${dateKey}`;
      const ref = doc(db, 'dayTemplates', docId);
      const snap = await getDocCacheFirst(ref);
      const existingTpl = snap?.exists()
        ? normalizeDayTemplate(snap.id, snap.data(), activeUser.uid, dateKey)
        : cloudDayTemplatesRef.current[dateKey] ?? null;

      const mergedBlocks = mergeTemplateBlocks(existingTpl?.blocks, tpl.blocks);
      mergedTemplatesSnapshot[dateKey] = {
        id: docId,
        ownerId: activeUser.uid,
        dateKey,
        blocks: mergedBlocks,
      };

      mainOps.push({
        ref,
        data: snap?.exists()
          ? {
              blocks: mergedBlocks,
              updatedAt: serverTimestamp(),
            }
          : {
              ownerId: activeUser.uid,
              dateKey,
              blocks: mergedBlocks,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
      });
      restoredCount += 1;
    }

    for (const [dateIso, log] of Object.entries(importedLogs)) {
      const docId = `${activeUser.uid}_${dateIso}`;
      const ref = doc(db, 'dailyLogs', docId);
      const snap = await getDocCacheFirst(ref);
      const existingLog = snap?.exists()
        ? normalizeDailyLog(snap.id, snap.data(), activeUser.uid, dateIso)
        : dailyLogsRef.current[dateIso] ?? null;

      const blocksForDate =
        mergedTemplatesSnapshot[dateIso]?.blocks ??
        mergedTemplatesSnapshot['default']?.blocks ??
        DEFAULT_DAILY_SCHEDULE;
      const mergedFields = mergeDailyLogRecord(existingLog ?? undefined, log, blocksForDate);

      mainOps.push({
        ref,
        data: snap?.exists()
          ? {
              notes: mergedFields.notes,
              completedBlockIds: mergedFields.completedBlockIds,
              totalBlocks: mergedFields.totalBlocks,
              completedCount: mergedFields.completedCount,
              completedMinutes: mergedFields.completedMinutes,
              totalScheduledMinutes: mergedFields.totalScheduledMinutes,
              scorePercent: mergedFields.scorePercent,
              classMinutes: mergedFields.classMinutes ?? 0,
              catchUpMinutes: mergedFields.catchUpMinutes ?? 0,
              distractionAlerts: mergedFields.distractionAlerts ?? 0,
              updatedAt: serverTimestamp(),
            }
          : {
              ownerId: activeUser.uid,
              ...mergedFields,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
      });
      restoredCount += 1;
    }

    for (const [dateIso, mock] of Object.entries(importedMocks)) {
      const docId = `${activeUser.uid}_${dateIso}`;
      const ref = doc(db, 'mockTests', docId);
      const snap = await getDocCacheFirst(ref);
      const existingMock = snap?.exists()
        ? normalizeMockTestLog(snap.id, snap.data(), activeUser.uid, dateIso)
        : mockTestsRef.current[dateIso] ?? null;

      const keepExistingMock = Boolean(existingMock && existingMock.enabled && !(!existingMock.enabled && mock.enabled));
      const finalMock = keepExistingMock && existingMock
        ? {
            enabled: existingMock.enabled,
            examName: existingMock.examName || mock.examName,
            marksScored: existingMock.marksScored,
            totalMarks: existingMock.totalMarks,
            percentage: existingMock.percentage,
            timeTakenMinutes: existingMock.timeTakenMinutes,
            weakTopics: existingMock.weakTopics || mock.weakTopics,
          }
        : {
            enabled: mock.enabled,
            examName: mock.examName,
            marksScored: mock.marksScored,
            totalMarks: mock.totalMarks,
            percentage: mock.percentage,
            timeTakenMinutes: mock.timeTakenMinutes,
            weakTopics: mock.weakTopics,
          };

      mainOps.push({
        ref,
        data: snap?.exists()
          ? {
              ...finalMock,
              updatedAt: serverTimestamp(),
            }
          : {
              ownerId: activeUser.uid,
              date: dateIso,
              ...finalMock,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
      });
      restoredCount += 1;
    }

    for (let i = 0; i < importedSessions.length; i += 1) {
      const sess = importedSessions[i];
      const mappedSubjectId = subjectIdMap.get(sess.subjectId) ?? sess.subjectId;
      if (!availableSubjectIds.has(mappedSubjectId)) continue;

      const canReuseId = sess.ownerId === activeUser.uid && /^[a-zA-Z0-9_\-]+$/.test(sess.id);
      const targetId = canReuseId
        ? sess.id.slice(0, 128)
        : toValidFirestoreId(`${uidPrefix}_${sess.id}`, 'sess', i);
      const ref = doc(db, 'sessions', targetId);
      const snap = await getDocCacheFirst(ref);
      const cleanSess = sanitizeSessionInput({ ...sess, subjectId: mappedSubjectId });

      mainOps.push({
        ref,
        data: snap?.exists()
          ? {
              ...cleanSess,
              updatedAt: serverTimestamp(),
            }
          : {
              ownerId: activeUser.uid,
              ...cleanSess,
              focusMinutesLogged: sess.focusMinutesLogged,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
      });
      restoredCount += 1;
    }

    for (let i = 0; i < importedTasks.length; i += 1) {
      const task = importedTasks[i];
      const mappedSubjectId = subjectIdMap.get(task.subjectId) ?? task.subjectId;
      if (!availableSubjectIds.has(mappedSubjectId)) continue;

      const canReuseId = task.ownerId === activeUser.uid && /^[a-zA-Z0-9_\-]+$/.test(task.id);
      const targetId = canReuseId
        ? task.id.slice(0, 128)
        : toValidFirestoreId(`${uidPrefix}_${task.id}`, 'task', i);
      const ref = doc(db, 'tasks', targetId);
      const snap = await getDocCacheFirst(ref);
      const cleanTask = sanitizeTaskInput({ ...task, subjectId: mappedSubjectId });

      mainOps.push({
        ref,
        data: snap?.exists()
          ? {
              ...cleanTask,
              updatedAt: serverTimestamp(),
            }
          : {
              ownerId: activeUser.uid,
              ...cleanTask,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
      });
      restoredCount += 1;
    }

    if (mainOps.length > 0) {
      await commitChunkedOps(mainOps);
    }

    // Restore Study Vault Folders first, then Vault Files metadata
    if (importedVaultFolders.length > 0) {
      const folderOps: BatchOp[] = [];
      const availableFolderIds = new Set(cloudVaultFoldersRef.current.map((f) => f.id));
      for (let i = 0; i < importedVaultFolders.length; i += 1) {
        const folder = importedVaultFolders[i];
        const targetId = toValidFirestoreId(folder.id, 'folder', i);
        availableFolderIds.add(targetId);
        const ref = doc(db, 'users', activeUser.uid, 'vaultFolders', targetId);
        const snap = await getDocCacheFirst(ref);
        const cleanFolder = sanitizeVaultFolderInput(folder);
        folderOps.push({
          ref,
          data: snap?.exists()
            ? {
                ...cleanFolder,
                updatedAt: serverTimestamp(),
              }
            : {
                ownerId: activeUser.uid,
                ...cleanFolder,
                isStarter: folder.isStarter,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              },
        });
        restoredCount += 1;
      }
      await commitChunkedOps(folderOps);

      if (importedVaultFiles.length > 0) {
        const fileOps: BatchOp[] = [];
        for (let i = 0; i < importedVaultFiles.length; i += 1) {
          const vf = importedVaultFiles[i];
          if (!availableFolderIds.has(vf.folderId)) continue;
          const targetId = toValidFirestoreId(vf.id, 'vfile', i);
          const ref = doc(db, 'users', activeUser.uid, 'vaultFiles', targetId);
          const snap = await getDocCacheFirst(ref);
          const cleanUrl = vf.url ? sanitizeSafeHttpUrl(vf.url) : '';
          fileOps.push({
            ref,
            data: snap?.exists()
              ? {
                  folderId: vf.folderId,
                  name: vf.name.slice(0, 160),
                  notes: vf.notes.slice(0, 600),
                  url: cleanUrl,
                  updatedAt: serverTimestamp(),
                }
              : {
                  ownerId: activeUser.uid,
                  folderId: vf.folderId,
                  name: vf.name.slice(0, 160),
                  fileType: vf.fileType,
                  mimeType: vf.mimeType.slice(0, 100),
                  sizeBytes: vf.sizeBytes,
                  url: cleanUrl,
                  storagePath: vf.storagePath.slice(0, 400),
                  storageMode: vf.storageMode,
                  notes: vf.notes.slice(0, 600),
                  uploadDate: vf.uploadDate,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                },
          });
          restoredCount += 1;
        }
        if (fileOps.length > 0) {
          await commitChunkedOps(fileOps);
        }
      }
    }

    // Restore Paid Batch Syllabus & Revision progress (non-destructive merge)
    if (importedSyllabusProgress.length > 0) {
      const existingById = new Map(
        cloudSyllabusProgressRef.current.map((t) => [t.id, t]),
      );
      const syllabusOps: BatchOp[] = [];
      for (let i = 0; i < importedSyllabusProgress.length; i += 1) {
        const item = importedSyllabusProgress[i];
        const targetId = toValidFirestoreId(item.id, 'syl', i);
        const cur = existingById.get(targetId);
        const hasProgress =
          item.classCompleted ||
          item.revisionCount > 0 ||
          item.classNotes.trim().length > 0 ||
          item.isCustom;
        if (!cur && !hasProgress) continue;

        const ref = doc(db, 'users', activeUser.uid, 'syllabusProgress', targetId);
        const snap = await getDocCacheFirst(ref);
        const mergedTitle = sanitizePlainText(cur?.title || item.title, 140) || 'Chapter';
        const mergedNotes = sanitizePlainText(cur?.classNotes || item.classNotes, 200);
        const mergedCompleted = Boolean(cur?.classCompleted || item.classCompleted);
        const mergedRevisionCount = Math.max(
          cur?.revisionCount ?? 0,
          item.revisionCount,
        );
        const mergedLastRevised =
          item.lastRevisedDate > (cur?.lastRevisedDate ?? '')
            ? item.lastRevisedDate
            : cur?.lastRevisedDate ?? '';
        const mergedCompletedDate = cur?.completedDate || item.completedDate;

        syllabusOps.push({
          ref,
          data: snap?.exists()
            ? {
                title: mergedTitle,
                classCompleted: mergedCompleted,
                classNotes: mergedNotes,
                revisionCount: mergedRevisionCount,
                lastRevisedDate: mergedLastRevised,
                completedDate: mergedCompletedDate,
                updatedAt: serverTimestamp(),
              }
            : {
                ownerId: activeUser.uid,
                subject: item.subject,
                teacherName:
                  sanitizePlainText(item.teacherName, 100) ||
                  SYLLABUS_SUBJECT_META[item.subject].teacherName,
                title: mergedTitle,
                orderIndex: item.orderIndex,
                isCustom: item.isCustom,
                classCompleted: mergedCompleted,
                classNotes: mergedNotes,
                revisionCount: mergedRevisionCount,
                lastRevisedDate: mergedLastRevised,
                completedDate: mergedCompletedDate,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              },
        });
        restoredCount += 1;
      }
      if (syllabusOps.length > 0) {
        await commitChunkedOps(syllabusOps);
      }
    }

    if (!options?.silent) {
      showToast(`Backup merged safely into cloud (${restoredCount} records)!`);
    }
    return { restoredCount, validFormat: true };
  };

  // Restore from Backup (.json) - non-destructive merge into Firestore or local preview
  const handleRestoreBackup = async (file: File) => {
    if (isRestoring) return;
    setIsRestoring(true);
    try {
      const rawText = await file.text();
      let parsedUnknown: unknown;
      try {
        parsedUnknown = JSON.parse(rawText);
      } catch {
        showToast('Invalid JSON file. Could not restore backup.');
        return;
      }

      if (!parsedUnknown || typeof parsedUnknown !== 'object' || Array.isArray(parsedUnknown)) {
        showToast('Unrecognized backup format.');
        return;
      }

      await mergeBackupPayload(parsedUnknown as Record<string, unknown>, { silent: false });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Restore failed.';
      showToast(`Restore error: ${msg}`);
    } finally {
      setIsRestoring(false);
    }
  };

  // Primary Per-User Google Drive Auto-Sync & Non-Destructive Auto-Restore
  const runGoogleDriveSync = async (mode: 'auto' | 'manual' | 'signin') => {
    const activeUser = userRef.current;
    if (!activeUser) {
      if (mode === 'manual') {
        showToast('Sign in with Google to enable automatic Google Drive backup.');
      }
      return;
    }

    if (!isAppOnline()) {
      recordOfflineQueuedChange('drive');
      if (mode === 'manual') {
        showToast('Offline right now — queued for automatic Google Drive sync when online.');
      }
      return;
    }

    if (driveSyncInFlightRef.current) return;
    driveSyncInFlightRef.current = true;

    try {
      let token = getDriveAccessToken();
      if (!token) {
        if (mode === 'manual') {
          try {
            token = await requestGoogleDriveAccessToken();
          } catch (err) {
            const msg = err instanceof Error ? err.message : '';
            if (!msg.includes('popup-closed-by-user')) {
              setDriveSyncStatus('error');
              showToast('Could not connect Google Drive. Please try again.');
            } else {
              setDriveSyncStatus('needs-reconnect');
            }
            return;
          }
        }
        if (!token) {
          setDriveSyncStatus('needs-reconnect');
          return;
        }
      }

      setDriveSyncStatus('syncing');

      let folderIds =
        driveFolderIdsRef.current && driveFolderIdsRef.current.uid === activeUser.uid
          ? driveFolderIdsRef.current
          : null;
      if (!folderIds) {
        const ensured = await ensureDriveBackupFolders(token);
        folderIds = { uid: activeUser.uid, ...ensured };
        driveFolderIdsRef.current = folderIds;
      }

      let restoredRemoteFiles = 0;
      let restoredRemoteRecords = 0;

      if (mode === 'signin' || mode === 'manual') {
        const remoteBackup = await downloadDriveBackupJson(token, folderIds.rootFolderId);
        if (remoteBackup) {
          suppressNextAutoDriveSyncRef.current = true;
          const mergeRes = await mergeBackupPayload(remoteBackup, { silent: true });
          restoredRemoteRecords = mergeRes.restoredCount;
        }
      }

      const binarySyncRes = await syncVaultBinariesWithDrive(
        token,
        folderIds.vaultFolderId,
        vaultFilesRef.current,
      );
      restoredRemoteFiles = binarySyncRes.restoredCount;

      const sealedPayload = await buildSealedBackupPayload();
      const uploaded = await uploadDriveBackupJson(
        token,
        folderIds.rootFolderId,
        sealedPayload,
      );

      setDriveSyncStatus('synced');
      setDriveLastSyncedAt(uploaded.modifiedTime);

      if (offlineSyncMetaRef.current.pendingDriveSync) {
        const clearedDriveMeta: OfflineSyncQueueMeta = {
          pendingCount: offlineSyncMetaRef.current.pendingFirestoreSync
            ? offlineSyncMetaRef.current.pendingCount
            : 0,
          pendingFirestoreSync: offlineSyncMetaRef.current.pendingFirestoreSync,
          pendingDriveSync: false,
          lastQueuedAt: offlineSyncMetaRef.current.lastQueuedAt,
          lastSyncedAt: new Date().toISOString(),
        };
        offlineSyncMetaRef.current = clearedDriveMeta;
        setOfflineSyncMeta(clearedDriveMeta);
        void saveOfflineSyncQueueMeta(activeUser.uid, clearedDriveMeta);
      }

      if (mode === 'manual') {
        if (restoredRemoteRecords > 0 || restoredRemoteFiles > 0) {
          showToast(
            `Google Drive synced (${DRIVE_BACKUP_FOLDER_NAME}) & merged saved data!`,
          );
        } else {
          showToast(`Google Drive backed up (${DRIVE_BACKUP_FOLDER_NAME})!`);
        }
      } else if (mode === 'signin' && (restoredRemoteRecords > 0 || restoredRemoteFiles > 0)) {
        showToast('Restored your saved study data from Google Drive!');
      }
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        clearDriveAccessToken();
        driveFolderIdsRef.current = null;
        setDriveSyncStatus('needs-reconnect');
        if (mode === 'manual') {
          showToast('Google Drive session expired. Click Sync Now to reconnect.');
        }
      } else {
        setDriveSyncStatus('error');
        if (mode === 'manual') {
          const msg = err instanceof Error ? err.message : 'Google Drive sync failed.';
          showToast(`Drive sync error: ${msg}`);
        }
      }
    } finally {
      driveSyncInFlightRef.current = false;
    }
  };

  // Automatic Guest-to-Cloud non-destructive merge when an offline user signs in with Google
  useEffect(() => {
    if (!authReady || !user || loadingData || !isOnline) return;
    if (guestSyncHandledUidRef.current === user.uid) return;
    guestSyncHandledUidRef.current = user.uid;

    let isDirty = false;
    try {
      isDirty = localStorage.getItem(CADENCE_GUEST_DIRTY_KEY) === 'true';
    } catch {
      isDirty = false;
    }
    if (!isDirty) return;

    void (async () => {
      try {
        const guest = await loadEncryptedLocalJson<Partial<GuestOfflineVaultPayload>>(
          CADENCE_GUEST_VAULT_KEY,
        );
        if (!guest || typeof guest !== 'object') return;
        const mergeRes = await mergeBackupPayload(
          guest as unknown as Record<string, unknown>,
          { silent: true },
        );
        try {
          localStorage.removeItem(CADENCE_GUEST_DIRTY_KEY);
        } catch {
          // ignore
        }
        if (mergeRes.restoredCount > 0) {
          showToast('Synced your offline guest progress & schedules to Google Cloud!');
          if (getDriveAccessToken()) {
            void runGoogleDriveSync('auto');
          }
        }
      } catch {
        // ignore merge failures so user data stays intact locally
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user, loadingData, isOnline]);

  // Initial Google Drive auto-restore & sync right after sign-in finishes loading Firestore
  useEffect(() => {
    if (!user || loadingData || !isOnline) return;
    if (getDriveAccessToken() && initialDriveRestoreUidRef.current !== user.uid) {
      initialDriveRestoreUidRef.current = user.uid;
      void runGoogleDriveSync('signin');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, loadingData, isOnline]);

  // Auto-flush queued offline Firestore writes & Google Drive backup as soon as internet reconnects
  useEffect(() => {
    if (!authReady || !user || loadingData || !isOnline) return;
    const pendingMeta = offlineSyncMetaRef.current;
    const hasPending =
      pendingMeta.pendingCount > 0 ||
      pendingMeta.pendingFirestoreSync ||
      pendingMeta.pendingDriveSync;
    if (!hasPending) return;

    let cancelled = false;
    void (async () => {
      setIsFlushingOfflineQueue(true);
      try {
        const flushed = await flushFirestorePendingWritesSafe(db);
        let driveSyncedOk = false;
        const hasDriveToken = Boolean(getDriveAccessToken());
        if (hasDriveToken && isAppOnline()) {
          await runGoogleDriveSync('auto');
          driveSyncedOk = true;
        }
        if (!cancelled) {
          const cleared: OfflineSyncQueueMeta = {
            pendingCount: 0,
            pendingFirestoreSync: !flushed,
            pendingDriveSync: hasDriveToken ? !driveSyncedOk : pendingMeta.pendingDriveSync,
            lastQueuedAt: pendingMeta.lastQueuedAt,
            lastSyncedAt: new Date().toISOString(),
          };
          offlineSyncMetaRef.current = cleared;
          setOfflineSyncMeta(cleared);
          await saveOfflineSyncQueueMeta(user.uid, cleared);
          if (flushed) {
            showToast(
              driveSyncedOk
                ? 'Back online — synced your offline changes to Cloud & Google Drive!'
                : 'Back online — synced your offline changes to Firebase Cloud!',
            );
          }
        }
      } finally {
        if (!cancelled) {
          setIsFlushingOfflineQueue(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline, authReady, user, loadingData]);

  // Automatic debounced Google Drive sync whenever schedules, logs, mocks, notes, settings, or Study Vault change
  useEffect(() => {
    if (!user || loadingData) return;

    if (driveBaselineReadyUidRef.current !== user.uid) {
      driveBaselineReadyUidRef.current = user.uid;
      return;
    }

    if (suppressNextAutoDriveSyncRef.current) {
      suppressNextAutoDriveSyncRef.current = false;
      return;
    }

    if (!isAppOnline()) {
      recordOfflineQueuedChange('drive');
      return;
    }

    if (!getDriveAccessToken()) {
      setDriveSyncStatus((curr) => (curr === 'syncing' ? curr : 'needs-reconnect'));
      return;
    }

    const timer = window.setTimeout(() => {
      void runGoogleDriveSync('auto');
    }, 2500);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    user,
    loadingData,
    cloudDayTemplates,
    cloudDailyLogs,
    cloudMockTests,
    cloudQuickPins,
    cloudCustomEvents,
    cloudSubjects,
    cloudSessions,
    cloudTasks,
    cloudVaultFolders,
    cloudVaultFiles,
    cloudSyllabusProgress,
    appTheme,
    alarmTune,
    breakAlarmTune,
    alarmVolume,
    ambientSound,
    ambientEnabled,
    enable3DDepth,
    keepScreenAwake,
    targetExamName,
    targetExamDate,
  ]);

  // Save DayTemplate (date-specific or default, non-destructive merge)
  const saveDayTemplate = async (dateKey: string, blocks: DailyScheduleBlock[]) => {
    const cleanBlocks = sanitizeDailyBlocks(blocks);
    if (!user) {
      markGuestDirty();
      setPreviewDayTemplates((prev) => ({
        ...prev,
        [dateKey]: {
          id: `preview_${dateKey}`,
          ownerId: 'preview',
          dateKey,
          blocks: cleanBlocks,
        },
      }));
      return;
    }

    const docId = `${user.uid}_${dateKey}`;
    const ref = doc(db, 'dayTemplates', docId);
    if (!isAppOnline()) {
      setCloudDayTemplates((prev) => ({
        ...prev,
        [dateKey]: {
          id: docId,
          ownerId: user.uid,
          dateKey,
          blocks: cleanBlocks,
        },
      }));
    }
    try {
      let existsAlready = Boolean(cloudDayTemplates[dateKey]);
      if (!existsAlready) {
        const snap = await getDocCacheFirst(ref);
        existsAlready = Boolean(snap?.exists());
      }
      if (!existsAlready) {
        await commitFirestoreOfflineSafe(
          setDoc(
            ref,
            {
              ownerId: user.uid,
              dateKey,
              blocks: cleanBlocks,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            { merge: true },
          ),
          { onQueuedOffline: () => recordOfflineQueuedChange('both') },
        );
      } else {
        await commitFirestoreOfflineSafe(
          setDoc(
            ref,
            {
              blocks: cleanBlocks,
              updatedAt: serverTimestamp(),
            },
            { merge: true },
          ),
          { onQueuedOffline: () => recordOfflineQueuedChange('both') },
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `dayTemplates/${docId}`);
    }
  };

  const handleSaveBlockEditor = async (
    savedBlock: DailyScheduleBlock,
    scope: 'date' | 'default',
  ) => {
    const targetKey = scope === 'default' ? 'default' : selectedDate;
    const baseBlocks =
      dayTemplates[targetKey]?.blocks ??
      (targetKey === 'default' ? DEFAULT_DAILY_SCHEDULE : activeBlocks);

    const exists = baseBlocks.some((b) => b.id === savedBlock.id);
    const nextBlocks = exists
      ? baseBlocks.map((b) => (b.id === savedBlock.id ? savedBlock : b))
      : [...baseBlocks, savedBlock];

    await saveDayTemplate(targetKey, nextBlocks);

    if (
      activeBlockId === savedBlock.id &&
      (scope === 'default' || activeTimerDateIso === selectedDate) &&
      !timerRunning
    ) {
      const secs = savedBlock.timerMinutes * 60;
      const nextRange = {
        startMinutes: savedBlock.startMinutes,
        endMinutes: savedBlock.endMinutes,
      };
      setActiveTimerScheduledRange(nextRange);
      activeTimerScheduledRangeRef.current = nextRange;
      setTimerTotalSeconds(secs);
      setTimerSecondsLeft(secs);
      saveTimerSnapshot({
        scheduledStartMinutes: savedBlock.startMinutes,
        scheduledEndMinutes: savedBlock.endMinutes,
        timerTotalSeconds: secs,
        timerSecondsLeft: secs,
      });
    }
  };

  const handleDeleteBlock = async (blockId: string) => {
    const nextBlocks = activeBlocks.filter((b) => b.id !== blockId);
    await saveDayTemplate(selectedDate, nextBlocks);
    if (activeBlockId === blockId && activeTimerDateIso === selectedDate) {
      setTimerRunning(false);
      setBreakActive(false);
      setActiveBlockId(null);
      setActiveTimerScheduledRange(null);
    }
  };

  const handleResetDateToDefault = async () => {
    if (!dayTemplates[selectedDate]) return;
    if (!user) {
      markGuestDirty();
      setPreviewDayTemplates((prev) => {
        const copy = { ...prev };
        delete copy[selectedDate];
        return copy;
      });
      return;
    }
    const docId = `${user.uid}_${selectedDate}`;
    if (!isAppOnline()) {
      setCloudDayTemplates((prev) => {
        const copy = { ...prev };
        delete copy[selectedDate];
        return copy;
      });
    }
    try {
      await commitFirestoreOfflineSafe(
        deleteDoc(doc(db, 'dayTemplates', docId)),
        { onQueuedOffline: () => recordOfflineQueuedChange('both') },
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `dayTemplates/${docId}`);
    }
  };

  const handleCopyScheduleToDates = async (targetDates: string[]) => {
    const cleanBlocks = sanitizeDailyBlocks(activeBlocks);
    if (!user) {
      markGuestDirty();
      setPreviewDayTemplates((prev) => {
        const next = { ...prev };
        for (const d of targetDates) {
          next[d] = {
            id: `preview_${d}`,
            ownerId: 'preview',
            dateKey: d,
            blocks: cleanBlocks,
          };
        }
        return next;
      });
      return;
    }

    if (!isAppOnline()) {
      setCloudDayTemplates((prev) => {
        const next = { ...prev };
        for (const d of targetDates) {
          next[d] = {
            id: `${user.uid}_${d}`,
            ownerId: user.uid,
            dateKey: d,
            blocks: cleanBlocks,
          };
        }
        return next;
      });
    }

    try {
      for (let i = 0; i < targetDates.length; i += 400) {
        const chunk = targetDates.slice(i, i + 400);
        const batch = writeBatch(db);
        for (const dateKey of chunk) {
          const docId = `${user.uid}_${dateKey}`;
          const ref = doc(db, 'dayTemplates', docId);
          let existsAlready = Boolean(cloudDayTemplates[dateKey]);
          if (!existsAlready) {
            const snap = await getDocCacheFirst(ref);
            existsAlready = Boolean(snap?.exists());
          }
          if (existsAlready) {
            batch.set(
              ref,
              {
                blocks: cleanBlocks,
                updatedAt: serverTimestamp(),
              },
              { merge: true },
            );
          } else {
            batch.set(
              ref,
              {
                ownerId: user.uid,
                dateKey,
                blocks: cleanBlocks,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              },
              { merge: true },
            );
          }
        }
        await commitFirestoreOfflineSafe(batch.commit(), {
          onQueuedOffline: () => recordOfflineQueuedChange('both'),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'dayTemplates');
    }
  };

  const handleSaveDailyNotes = async (notes: string) => {
    const cleanNotes = notes.slice(0, 2000);
    if (user && dailyLogsRef.current[selectedDate]) {
      const docId = `${user.uid}_${selectedDate}`;
      const logRef = doc(db, 'dailyLogs', docId);
      if (!isAppOnline()) {
        setCloudDailyLogs((prev) => {
          const cur = prev[selectedDate];
          if (!cur) return prev;
          return {
            ...prev,
            [selectedDate]: {
              ...cur,
              notes: cleanNotes,
            },
          };
        });
      }
      try {
        await commitFirestoreOfflineSafe(
          setDoc(
            logRef,
            {
              notes: cleanNotes,
              updatedAt: serverTimestamp(),
            },
            { merge: true },
          ),
          { onQueuedOffline: () => recordOfflineQueuedChange('both') },
        );
        return;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `dailyLogs/${docId}`);
        return;
      }
    }
    await persistDailyLog(
      selectedDate,
      currentDailyLog?.completedBlockIds ?? [],
      cleanNotes,
      activeBlocks,
    );
  };

  const handleStartNextDay = async () => {
    await persistDailyLog(
      selectedDate,
      currentDailyLog?.completedBlockIds ?? [],
      currentDailyLog?.notes ?? '',
      activeBlocks,
    );
    stopAlarmLoop();
    timerEndTimeRef.current = null;
    breakEndTimeRef.current = null;
    awayHiddenAtRef.current = null;
    exitStrictFocusLockCleanly();
    setAwayCheckInState(null);
    const nextDate = selectedDate < MAX_DATE_ISO ? addDaysIso(selectedDate, 1) : selectedDate;
    setTimerRunning(false);
    setBreakActive(false);
    setActiveBlockId(null);
    setActiveTimerDateIso(getTodayClampedIso());
    activeTimerDateIsoRef.current = getTodayClampedIso();
    setActiveTimerScheduledRange(null);
    activeTimerScheduledRangeRef.current = null;
    setTimerTotalSeconds(3600);
    setTimerSecondsLeft(3600);
    saveTimerSnapshot({
      activeBlockId: null,
      dateIso: getTodayClampedIso(),
      scheduledStartMinutes: null,
      scheduledEndMinutes: null,
      timerRunning: false,
      timerTotalSeconds: 3600,
      timerSecondsLeft: 3600,
      timerEndTime: null,
      breakActive: false,
      breakEndTime: null,
      awayHiddenAt: null,
    });
    if (selectedDate < MAX_DATE_ISO) {
      setSelectedDate(nextDate);
    }
  };

  // --- Weekly Grid & Assignments CRUD (non-destructive merge:true) ---
  const handleSeedSampleData = async () => {
    if (!user || isSeeding) return;
    setIsSeeding(true);
    try {
      const sample = createSampleDataset(user.uid);
      const batch = writeBatch(db);
      const uidPrefix = user.uid.slice(0, 16);
      const subjectIdMap = new Map<string, string>();
      for (const sub of sample.subjects) {
        const docId = `${uidPrefix}_${sub.id}`;
        subjectIdMap.set(sub.id, docId);
        const ref = doc(db, 'subjects', docId);
        const snap = await getDocCacheFirst(ref);
        batch.set(
          ref,
          snap?.exists()
            ? {
                ...sanitizeSubjectInput(sub),
                updatedAt: serverTimestamp(),
              }
            : {
                ownerId: user.uid,
                ...sanitizeSubjectInput(sub),
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              },
          { merge: true },
        );
      }
      for (const sess of sample.sessions) {
        const docId = `${uidPrefix}_${sess.id}`;
        const mappedSubjectId = subjectIdMap.get(sess.subjectId) ?? sess.subjectId;
        const ref = doc(db, 'sessions', docId);
        const snap = await getDocCacheFirst(ref);
        batch.set(
          ref,
          snap?.exists()
            ? {
                ...sanitizeSessionInput({ ...sess, subjectId: mappedSubjectId }),
                updatedAt: serverTimestamp(),
              }
            : {
                ownerId: user.uid,
                ...sanitizeSessionInput({ ...sess, subjectId: mappedSubjectId }),
                focusMinutesLogged: sess.focusMinutesLogged,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              },
          { merge: true },
        );
      }
      for (const task of sample.tasks) {
        const docId = `${uidPrefix}_${task.id}`;
        const mappedSubjectId = subjectIdMap.get(task.subjectId) ?? task.subjectId;
        const ref = doc(db, 'tasks', docId);
        const snap = await getDocCacheFirst(ref);
        batch.set(
          ref,
          snap?.exists()
            ? {
                ...sanitizeTaskInput({ ...task, subjectId: mappedSubjectId }),
                updatedAt: serverTimestamp(),
              }
            : {
                ownerId: user.uid,
                ...sanitizeTaskInput({ ...task, subjectId: mappedSubjectId }),
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              },
          { merge: true },
        );
      }
      await commitFirestoreOfflineSafe(batch.commit(), {
        onQueuedOffline: () => recordOfflineQueuedChange('both'),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'subjects/sessions/tasks');
    } finally {
      setIsSeeding(false);
    }
  };

  const handleSaveSubject = async (input: {
    name: string;
    code: string;
    instructor: string;
    color: SubjectColor;
    weeklyTargetMinutes: number;
  }) => {
    const sanitized = sanitizeSubjectInput(input);
    const editing = subjectModalState.editing;
    if (!user) {
      markGuestDirty();
      if (editing) {
        setPreviewSubjects((prev) =>
          prev.map((s) => (s.id === editing.id ? { ...s, ...sanitized } : s)),
        );
      } else {
        setPreviewSubjects((prev) => [
          ...prev,
          { id: `sub_${Date.now()}`, ownerId: 'preview', ...sanitized },
        ]);
      }
      return;
    }
    if (editing) {
      if (!isAppOnline()) {
        setCloudSubjects((prev) =>
          prev.map((s) => (s.id === editing.id ? { ...s, ...sanitized } : s)),
        );
      }
      await commitFirestoreOfflineSafe(
        setDoc(
          doc(db, 'subjects', editing.id),
          {
            ...sanitized,
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        ),
        { onQueuedOffline: () => recordOfflineQueuedChange('both') },
      );
    } else {
      const ref = doc(collection(db, 'subjects'));
      if (!isAppOnline()) {
        setCloudSubjects((prev) => [
          ...prev,
          { id: ref.id, ownerId: user.uid, ...sanitized },
        ]);
      }
      await commitFirestoreOfflineSafe(
        setDoc(
          ref,
          {
            ownerId: user.uid,
            ...sanitized,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        ),
        { onQueuedOffline: () => recordOfflineQueuedChange('both') },
      );
    }
  };

  const handleSaveSession = async (input: {
    subjectId: string;
    title: string;
    dayOfWeek: number;
    startMinutes: number;
    durationMinutes: number;
    sessionType: SessionType;
    location: string;
    notes: string;
    completed: boolean;
  }) => {
    const sanitized = sanitizeSessionInput(input);
    const editing = sessionModalState.editing;
    if (!user) {
      markGuestDirty();
      if (editing) {
        setPreviewSessions((prev) =>
          prev.map((s) => (s.id === editing.id ? { ...s, ...sanitized } : s)),
        );
      } else {
        setPreviewSessions((prev) => [
          ...prev,
          { id: `sess_${Date.now()}`, ownerId: 'preview', ...sanitized, focusMinutesLogged: 0 },
        ]);
      }
      return;
    }
    if (editing) {
      if (!isAppOnline()) {
        setCloudSessions((prev) =>
          prev.map((s) => (s.id === editing.id ? { ...s, ...sanitized } : s)),
        );
      }
      await commitFirestoreOfflineSafe(
        setDoc(
          doc(db, 'sessions', editing.id),
          {
            ...sanitized,
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        ),
        { onQueuedOffline: () => recordOfflineQueuedChange('both') },
      );
    } else {
      const ref = doc(collection(db, 'sessions'));
      if (!isAppOnline()) {
        setCloudSessions((prev) => [
          ...prev,
          { id: ref.id, ownerId: user.uid, ...sanitized, focusMinutesLogged: 0 },
        ]);
      }
      await commitFirestoreOfflineSafe(
        setDoc(
          ref,
          {
            ownerId: user.uid,
            ...sanitized,
            focusMinutesLogged: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        ),
        { onQueuedOffline: () => recordOfflineQueuedChange('both') },
      );
    }
  };

  const handleDeleteSession = async (session: StudySession) => {
    if (!user) {
      markGuestDirty();
      setPreviewSessions((prev) => prev.filter((s) => s.id !== session.id));
      return;
    }
    if (!isAppOnline()) {
      setCloudSessions((prev) => prev.filter((s) => s.id !== session.id));
    }
    await commitFirestoreOfflineSafe(
      deleteDoc(doc(db, 'sessions', session.id)),
      { onQueuedOffline: () => recordOfflineQueuedChange('both') },
    );
  };

  const handleToggleSessionComplete = async (session: StudySession) => {
    if (!user) {
      markGuestDirty();
      setPreviewSessions((prev) =>
        prev.map((s) => (s.id === session.id ? { ...s, completed: !s.completed } : s)),
      );
      return;
    }
    if (!isAppOnline()) {
      setCloudSessions((prev) =>
        prev.map((s) => (s.id === session.id ? { ...s, completed: !s.completed } : s)),
      );
    }
    await commitFirestoreOfflineSafe(
      setDoc(
        doc(db, 'sessions', session.id),
        {
          completed: !session.completed,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      ),
      { onQueuedOffline: () => recordOfflineQueuedChange('both') },
    );
  };

  const handleSaveTask = async (input: {
    subjectId: string;
    title: string;
    dueDate: string;
    priority: TaskPriority;
    completed: boolean;
  }) => {
    const sanitized = sanitizeTaskInput(input);
    const editing = taskModalState.editing;
    if (!user) {
      markGuestDirty();
      if (editing) {
        setPreviewTasks((prev) =>
          prev.map((t) => (t.id === editing.id ? { ...t, ...sanitized } : t)),
        );
      } else {
        setPreviewTasks((prev) => [
          ...prev,
          { id: `task_${Date.now()}`, ownerId: 'preview', ...sanitized },
        ]);
      }
      return;
    }
    if (editing) {
      if (!isAppOnline()) {
        setCloudTasks((prev) =>
          prev.map((t) => (t.id === editing.id ? { ...t, ...sanitized } : t)),
        );
      }
      await commitFirestoreOfflineSafe(
        setDoc(
          doc(db, 'tasks', editing.id),
          {
            ...sanitized,
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        ),
        { onQueuedOffline: () => recordOfflineQueuedChange('both') },
      );
    } else {
      const ref = doc(collection(db, 'tasks'));
      if (!isAppOnline()) {
        setCloudTasks((prev) => [
          ...prev,
          { id: ref.id, ownerId: user.uid, ...sanitized },
        ]);
      }
      await commitFirestoreOfflineSafe(
        setDoc(
          ref,
          {
            ownerId: user.uid,
            ...sanitized,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        ),
        { onQueuedOffline: () => recordOfflineQueuedChange('both') },
      );
    }
  };

  const handleToggleTask = async (task: StudyTask) => {
    if (!user) {
      markGuestDirty();
      setPreviewTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, completed: !t.completed } : t)),
      );
      return;
    }
    if (!isAppOnline()) {
      setCloudTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, completed: !t.completed } : t)),
      );
    }
    await commitFirestoreOfflineSafe(
      setDoc(
        doc(db, 'tasks', task.id),
        {
          completed: !task.completed,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      ),
      { onQueuedOffline: () => recordOfflineQueuedChange('both') },
    );
  };

  const handleDeleteTask = async (task: StudyTask) => {
    if (!user) {
      markGuestDirty();
      setPreviewTasks((prev) => prev.filter((t) => t.id !== task.id));
      return;
    }
    if (!isAppOnline()) {
      setCloudTasks((prev) => prev.filter((t) => t.id !== task.id));
    }
    await commitFirestoreOfflineSafe(
      deleteDoc(doc(db, 'tasks', task.id)),
      { onQueuedOffline: () => recordOfflineQueuedChange('both') },
    );
  };

  // --- Study Vault (Teacher Folders & Materials CRUD) ---
  const handleCreateOrUpdateVaultFolder = async (
    folder: Omit<VaultFolder, 'ownerId'>,
    isNew: boolean,
  ) => {
    const clean = sanitizeVaultFolderInput(folder);
    const folderId = toValidFirestoreId(folder.id, 'folder');

    if (!user) {
      markGuestDirty();
      if (isNew) {
        setPreviewVaultFolders((prev) => [
          ...prev,
          { id: folderId, ownerId: 'preview', ...clean, isStarter: folder.isStarter },
        ]);
      } else {
        setPreviewVaultFolders((prev) =>
          prev.map((f) => (f.id === folderId ? { ...f, ...clean } : f)),
        );
      }
      return;
    }

    const folderPath = `users/${user.uid}/vaultFolders/${folderId}`;
    const ref = doc(db, 'users', user.uid, 'vaultFolders', folderId);
    if (!isAppOnline()) {
      if (isNew) {
        setCloudVaultFolders((prev) => [
          ...prev,
          { id: folderId, ownerId: user.uid, ...clean, isStarter: Boolean(folder.isStarter) },
        ]);
      } else {
        setCloudVaultFolders((prev) =>
          prev.map((f) => (f.id === folderId ? { ...f, ...clean } : f)),
        );
      }
    }
    try {
      if (isNew) {
        await commitFirestoreOfflineSafe(
          setDoc(
            ref,
            {
              ownerId: user.uid,
              ...clean,
              isStarter: Boolean(folder.isStarter),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            { merge: true },
          ),
          { onQueuedOffline: () => recordOfflineQueuedChange('both') },
        );
      } else {
        await commitFirestoreOfflineSafe(
          setDoc(
            ref,
            {
              ...clean,
              updatedAt: serverTimestamp(),
            },
            { merge: true },
          ),
          { onQueuedOffline: () => recordOfflineQueuedChange('both') },
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, folderPath);
    }
  };

  const handleDeleteVaultFolder = async (folder: VaultFolder) => {
    const filesInFolder = vaultFiles.filter((f) => f.folderId === folder.id);
    for (const file of filesInFolder) {
      await removeVaultMaterialBinary(file);
    }

    if (!user) {
      markGuestDirty();
      setPreviewVaultFiles((prev) => prev.filter((f) => f.folderId !== folder.id));
      setPreviewVaultFolders((prev) => prev.filter((f) => f.id !== folder.id));
      return;
    }

    if (!isAppOnline()) {
      setCloudVaultFiles((prev) => prev.filter((f) => f.folderId !== folder.id));
      setCloudVaultFolders((prev) => prev.filter((f) => f.id !== folder.id));
    }

    try {
      const batch = writeBatch(db);
      for (const file of filesInFolder) {
        batch.delete(doc(db, 'users', user.uid, 'vaultFiles', file.id));
      }
      batch.delete(doc(db, 'users', user.uid, 'vaultFolders', folder.id));
      await commitFirestoreOfflineSafe(batch.commit(), {
        onQueuedOffline: () => recordOfflineQueuedChange('both'),
      });
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.DELETE,
        `users/${user.uid}/vaultFolders/${folder.id}`,
      );
    }
  };

  const handleSaveVaultFile = async (file: Omit<VaultFile, 'ownerId'>) => {
    const fileId = toValidFirestoreId(file.id, 'vfile');
    const cleanUrl = file.url ? sanitizeSafeHttpUrl(file.url) : '';

    if (!user) {
      markGuestDirty();
      setPreviewVaultFiles((prev) => [
        {
          ...file,
          id: fileId,
          ownerId: 'preview',
          url: cleanUrl,
        },
        ...prev,
      ]);
      return;
    }

    const filePath = `users/${user.uid}/vaultFiles/${fileId}`;
    const cleanFolderId = toValidFirestoreId(file.folderId, 'folder');
    if (!isAppOnline()) {
      setCloudVaultFiles((prev) => [
        {
          ...file,
          id: fileId,
          folderId: cleanFolderId,
          ownerId: user.uid,
          url: cleanUrl,
        },
        ...prev,
      ]);
    }
    try {
      await commitFirestoreOfflineSafe(
        setDoc(
          doc(db, 'users', user.uid, 'vaultFiles', fileId),
          {
            ownerId: user.uid,
            folderId: cleanFolderId,
            name: file.name.trim().slice(0, 160) || 'Study Material',
            fileType: file.fileType,
            mimeType: file.mimeType.slice(0, 100) || 'application/octet-stream',
            sizeBytes: Math.max(0, Math.round(file.sizeBytes)),
            url: cleanUrl,
            storagePath: file.storagePath.slice(0, 400),
            storageMode: file.storageMode,
            notes: file.notes.trim().slice(0, 600),
            uploadDate: file.uploadDate,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        ),
        { onQueuedOffline: () => recordOfflineQueuedChange('both') },
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, filePath);
    }
  };

  const handleDeleteVaultFile = async (file: VaultFile) => {
    await removeVaultMaterialBinary(file);
    if (!user) {
      markGuestDirty();
      setPreviewVaultFiles((prev) => prev.filter((f) => f.id !== file.id));
      return;
    }
    const filePath = `users/${user.uid}/vaultFiles/${file.id}`;
    if (!isAppOnline()) {
      setCloudVaultFiles((prev) => prev.filter((f) => f.id !== file.id));
    }
    try {
      await commitFirestoreOfflineSafe(
        deleteDoc(doc(db, 'users', user.uid, 'vaultFiles', file.id)),
        { onQueuedOffline: () => recordOfflineQueuedChange('both') },
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, filePath);
    }
  };

  const activeBlockObj = activeTimerBlocks.find((b) => b.id === activeBlockId) ?? null;
  const activeBlockTitle = activeBlockObj?.subjectName ?? null;
  const effective3D =
    enable3DDepth || appTheme === '3d-tactile-glass' || isScenicThemeId(appTheme);

  // Sync Notification Bar / Lock-Screen Media Session Timer Controls
  useEffect(() => {
    const hasActiveSession = Boolean(
      activeBlockObj && !classMode?.active && (timerRunning || breakActive || timerSecondsLeft < timerTotalSeconds),
    );
    if (!hasActiveSession || !activeBlockObj) {
      stopTimerMediaSession();
      void clearActiveTimerNotification();
      return;
    }

    const activeSeconds = breakActive ? breakSecondsLeft : timerSecondsLeft;
    const totalSecs = breakActive ? 300 : timerTotalSeconds;
    const runningNow = breakActive || timerRunning;

    syncTimerMediaSession({
      active: true,
      running: runningNow,
      subjectName: activeBlockObj.subjectName,
      secondsLeft: activeSeconds,
      totalSeconds: totalSecs,
      isBreak: breakActive,
      callbacks: {
        onPlay: () => {
          if (breakActiveRef.current) {
            handleEndBreakAndResume();
          } else {
            setTimerRunningState(true);
          }
        },
        onPause: () => {
          if (!breakActiveRef.current) {
            setTimerRunningState(false);
          }
        },
        onStop: () => {
          handleResetTimer();
        },
      },
    });

    if (notifTimerEnabled) {
      updateActiveTimerNotification({
        enabled: true,
        running: runningNow,
        subjectName: activeBlockObj.subjectName,
        secondsLeft: activeSeconds,
        isBreak: breakActive,
      });
    } else {
      void clearActiveTimerNotification();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    activeBlockObj,
    classMode?.active,
    timerRunning,
    breakActive,
    timerSecondsLeft,
    breakSecondsLeft,
    timerTotalSeconds,
    notifTimerEnabled,
  ]);

  return (
    <div className="min-h-screen theme-canvas flex flex-col transition-colors relative">
      {activeTab !== 'download' && <ScenicBackdrop theme={appTheme} />}

      {activeTab === 'download' ? (
        <LandingDownloadPage
          user={user}
          onBackToApp={() => {
            setActiveTab('daily');
            setRoutineExpanded(false);
          }}
          onSignIn={() => void handleSignIn()}
          onNotify={showToast}
        />
      ) : (
      <div className="relative z-10 flex-1 flex flex-col">
        <TopBar
          routineExpanded={routineExpanded}
          activeTab={activeTab}
          onSelectTab={(tab) => {
            setActiveTab(tab);
            setRoutineExpanded(tab !== 'download');
          }}
          onCollapseHome={() => {
            setRoutineExpanded(false);
            setActiveTab('daily');
          }}
          onOpenGetApp={() => setGetAppModalOpen(true)}
          user={user}
          authReady={authReady}
          onSignIn={() => void handleSignIn()}
          onSignOut={() => void handleSignOut()}
          onOpenSettings={(section) => {
            setSettingsSection(section ?? 'themes');
            setSettingsModalOpen(true);
          }}
          onOpenCalendarModal={() => setMonthlyCalendarOpen(true)}
          onOpenStudyPartner={() => setStudyPartnerModalOpen(true)}
          driveSyncStatus={driveSyncStatus}
          driveLastSyncedAt={driveLastSyncedAt}
          onSyncDriveNow={() => void runGoogleDriveSync('manual')}
          isAmoledMode={appTheme === 'true-amoled'}
          onToggleAmoledMode={handleToggleAmoledMode}
        />

        {/* Prominent Top Class Mode Active Banner */}
        {classMode?.active && (
          <div
            role="status"
            className="mx-3 sm:mx-6 lg:mx-8 mt-3 theme-surface border-2 border-amber-400/70 rounded-2xl px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-lg"
          >
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0">
                <GraduationCap className="w-5 h-5 text-amber-400" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold theme-text leading-snug">
                  🎓 Class Mode Active &mdash; Self-study timer paused while you attend your class
                </p>
                <p className="text-xs theme-muted mt-0.5 flex flex-wrap items-center gap-2">
                  <span>{classMode.label}</span>
                  <span aria-hidden="true">&middot;</span>
                  <span className="font-mono font-semibold text-accent tabular-nums">
                    Class Watch Time: {formatCountdownHMS(classElapsedSeconds)}
                  </span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleEndClassAndResume()}
              className="tactile-btn inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold btn-accent rounded-xl whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5" />
              <span>▶️ Class Over &mdash; Resume Self-Study Timer</span>
            </button>
          </div>
        )}

        {!routineExpanded ? (
          <CleanHomeScreen
            user={user}
            selectedDate={selectedDate}
            studyStreak={studyStreak}
            completedCount={
              (currentDailyLog?.completedBlockIds ?? []).filter((id) =>
                activeBlocks.some((b) => b.id === id),
              ).length
            }
            totalBlocks={activeBlocks.length}
            dueRevisionCount={suggestedRevisions.length}
            targetExamName={targetExamName}
            targetExamDate={targetExamDate}
            onSaveTargetExam={handleSaveTargetExam}
            onEnterRoutine={(tab) => {
              setActiveTab(tab ?? 'daily');
              setRoutineExpanded(true);
            }}
            onOpenGetApp={() => setGetAppModalOpen(true)}
            onSignIn={() => void handleSignIn()}
          />
        ) : (
        <div className="flex-1 flex flex-col lg:flex-row">
          <Sidebar
            user={user}
            authReady={authReady}
            onSignIn={() => void handleSignIn()}
            onSignOut={() => void handleSignOut()}
            selectedDate={selectedDate}
            activeTimerDateIso={activeTimerDateIso}
            activeTimerStartMinutes={
              activeBlockObj?.startMinutes ?? activeTimerScheduledRange?.startMinutes ?? null
            }
            activeTimerEndMinutes={
              activeBlockObj?.endMinutes ?? activeTimerScheduledRange?.endMinutes ?? null
            }
            activeBlockTitle={activeBlockTitle}
            timerSecondsLeft={timerSecondsLeft}
            timerTotalSeconds={timerTotalSeconds}
            timerRunning={timerRunning}
            breakActive={breakActive}
            breakSecondsLeft={breakSecondsLeft}
            onToggleTimer={() => setTimerRunningState(!timerRunning)}
            onNotifyBlockedTimer={() => {
              const guard = getActiveTimerSlotGuard();
              if (guard.message) showToast(guard.message);
            }}
            onResetTimer={handleResetTimer}
            dailyLogs={dailyLogs}
            studyStreak={studyStreak}
            onDownloadBackup={handleDownloadBackup}
            onRestoreBackup={(file) => void handleRestoreBackup(file)}
            isRestoring={isRestoring}
          />

          <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-6">
            {authBannerError && (
              <div className="bg-rose-500/15 border border-rose-500/40 rounded-lg px-4 py-3 text-xs text-rose-600 dark:text-rose-200 flex items-center justify-between">
                <span>{authBannerError}</span>
                <button
                  type="button"
                  onClick={() => setAuthBannerError(null)}
                  className="font-semibold underline"
                >
                  Dismiss
                </button>
              </div>
            )}

            {activeTab === 'daily' && (
              <DailyScheduleView
                selectedDate={selectedDate}
                onSelectDate={(iso) => setSelectedDate(iso)}
                blocks={activeBlocks}
                isCustomDateSchedule={isCustomDateSchedule}
                dailyLog={currentDailyLog}
                dayTemplates={dayTemplates}
                dailyLogs={dailyLogs}
                studyStreak={studyStreak}
                customEvents={customEvents}
                quickPins={quickPins}
                onSaveQuickPins={handleSaveQuickPins}
                mockTest={currentMockTest}
                onSaveMockTest={handleSaveMockTest}
                onOpenMockHistoryTab={() => setActiveTab('mocks')}
                activeBlockId={activeBlockId}
                activeTimerDateIso={activeTimerDateIso}
                activeTimerBlock={activeBlockObj}
                timerSecondsLeft={timerSecondsLeft}
                timerTotalSeconds={timerTotalSeconds}
                timerRunning={timerRunning}
                breakActive={breakActive}
                breakSecondsLeft={breakSecondsLeft}
                onStartBreak={handleStartBreak}
                onEndBreakAndResume={handleEndBreakAndResume}
                onStartBlockTimer={handleStartBlockTimer}
                onNotifySlotBlocked={(blk, dateIso) => {
                  const guard = getSlotStartGuard(
                    dateIso,
                    blk.startMinutes,
                    blk.endMinutes,
                    new Date(),
                  );
                  if (guard.message) {
                    showToast(guard.message);
                  }
                }}
                onToggleTimer={() => setTimerRunningState(!timerRunning)}
                onResetTimer={handleResetTimer}
                onToggleBlockComplete={(b) => void handleToggleBlockComplete(b)}
                onCompleteActiveBlockNow={() => void handleCompleteActiveBlockNow()}
                onAddBlock={() => setBlockModalState({ open: true, editing: null })}
                onEditBlock={(b) => setBlockModalState({ open: true, editing: b })}
                onDeleteBlock={(id) => void handleDeleteBlock(id)}
                onResetDateToDefault={() => void handleResetDateToDefault()}
                onOpenCopyModal={() => setCopyModalOpen(true)}
                onSaveDailyNotes={handleSaveDailyNotes}
                onStartNextDay={handleStartNextDay}
                onOpenCalendarTab={() => setActiveTab('calendar')}
                strictFocusEnabled={strictFocusEnabled}
                onToggleStrictFocus={handleToggleStrictFocus}
                keepScreenAwake={keepScreenAwake}
                onToggleKeepScreenAwake={(enabled) => void handleToggleKeepScreenAwake(enabled)}
                classModeActive={Boolean(classMode?.active)}
                onAttendLiveClass={() => startClassMode('Live / Recorded Class Session', true)}
                onLogCatchUpTime={handleLogCatchUpTime}
                alarmTune={alarmTune}
                onChangeAlarmTune={(tune) => void handleChangeAlarmTune(tune)}
                ambientSound={ambientSound}
                onChangeAmbientSound={(sound) => void handleChangeAmbientSound(sound)}
                ambientEnabled={ambientEnabled}
                onToggleAmbientEnabled={(enabled) => void handleToggleAmbientEnabled(enabled)}
                alarmVolume={alarmVolume}
                onChangeAlarmVolume={setAlarmVolume}
                onCommitAlarmVolume={(vol) => void handleCommitAlarmVolume(vol)}
                onToggleSoundMute={handleToggleSoundMute}
                notifTimerEnabled={notifTimerEnabled}
                onToggleNotifTimer={handleToggleNotifTimer}
                onEnterFocusMode={enterStrictFocusLock}
                targetExamName={targetExamName}
                targetExamDate={targetExamDate}
                onSaveTargetExam={handleSaveTargetExam}
                suggestedRevisions={suggestedRevisions}
                onOpenSyllabusTab={() => setActiveTab('syllabus')}
                onIncrementTopicRevision={handleIncrementSyllabusRevision}
              />
            )}

            {activeTab === 'syllabus' && (
              <BatchSyllabusView
                syllabusTopics={syllabusTopics}
                todayIso={todayIsoForRevision}
                onToggleClassCompleted={handleToggleSyllabusCompleted}
                onUpdateClassNotes={handleUpdateSyllabusNotes}
                onIncrementRevision={handleIncrementSyllabusRevision}
                onDecrementRevision={handleDecrementSyllabusRevision}
                onAddCustomTopic={handleAddCustomSyllabusTopic}
                onDeleteCustomTopic={handleDeleteCustomSyllabusTopic}
                onNotify={showToast}
              />
            )}

            {activeTab === 'vault' && (
              <StudyVaultView
                uid={user?.uid ?? null}
                folders={vaultFolders}
                files={vaultFiles}
                onCreateOrUpdateFolder={handleCreateOrUpdateVaultFolder}
                onDeleteFolder={handleDeleteVaultFolder}
                onSaveVaultFile={handleSaveVaultFile}
                onDeleteVaultFile={handleDeleteVaultFile}
                onNotify={showToast}
                classModeActive={Boolean(classMode?.active)}
                onAttendMaterial={(file) => startClassMode(file.name, false)}
                onAttendLiveClass={() => startClassMode('Live / Recorded Class Session', true)}
                onEndClassAndResume={() => void handleEndClassAndResume()}
                vaultPinRecord={vaultPinRecord}
                onSaveVaultPinRecord={handleSaveVaultPinRecord}
              />
            )}

            {activeTab === 'calendar' && (
              <Calendar2026_2027View
                selectedDate={selectedDate}
                onSelectDateAndOpen={(iso) => {
                  setSelectedDate(iso);
                  setActiveTab('daily');
                }}
                dayTemplates={dayTemplates}
                dailyLogs={dailyLogs}
                mockTests={mockTests}
                customEvents={customEvents}
                onSaveCustomEvents={handleSaveCustomEvents}
                onOpenCopyModal={() => setCopyModalOpen(true)}
              />
            )}

            {activeTab === 'mocks' && (
              <MockTestHistoryView
                mockTests={mockTests}
                onOpenDate={(iso) => {
                  setSelectedDate(iso);
                  setActiveTab('daily');
                }}
              />
            )}

            {activeTab === 'weekly' && (
              <WeeklyTimetable
                subjects={subjects}
                sessions={sessions}
                tasks={tasks}
                selectedSubjectFilter="all"
                onQuickCreate={(day, startMins) =>
                  setSessionModalState({
                    open: true,
                    editing: null,
                    defaultDay: day,
                    defaultStartMinutes: startMins,
                  })
                }
                onEditSession={(sess) =>
                  setSessionModalState({
                    open: true,
                    editing: sess,
                    defaultDay: sess.dayOfWeek,
                    defaultStartMinutes: sess.startMinutes,
                  })
                }
                onToggleComplete={(sess) => void handleToggleSessionComplete(sess)}
                onGoToDailyFocus={() => setActiveTab('daily')}
                isSignedIn={Boolean(user)}
                isLoadingData={loadingData}
                onSeedSampleData={() => void handleSeedSampleData()}
                isSeeding={isSeeding}
              />
            )}

            {activeTab === 'assignments' && (
              <AssignmentsView
                subjects={subjects}
                tasks={tasks}
                selectedSubjectFilter="all"
                onAddTask={() => setTaskModalState({ open: true, editing: null })}
                onEditTask={(task) => setTaskModalState({ open: true, editing: task })}
                onToggleTask={(task) => void handleToggleTask(task)}
                onDeleteTask={(task) => void handleDeleteTask(task)}
              />
            )}
          </main>
        </div>
        )}
      </div>
      )}

      <OfflineIndicator
        syncing={isFlushingOfflineQueue || driveSyncStatus === 'syncing'}
        pendingCount={offlineSyncMeta.pendingCount}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-4 sm:left-auto right-4 z-50 max-w-md theme-surface border border-accent px-4 py-2.5 rounded-lg shadow-lg text-xs font-semibold theme-text"
        >
          {toastMessage}
        </div>
      )}

      {/* Dedicated Settings Modal (Scenic 3D Themes, Tactile Depth, Multi-Tune Alarms & Backup) */}
      <SettingsModal
        open={settingsModalOpen}
        initialSection={settingsSection}
        onClose={() => setSettingsModalOpen(false)}
        user={user}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
        appTheme={appTheme}
        onChangeTheme={(t) => void handleChangeTheme(t)}
        isAmoledMode={appTheme === 'true-amoled'}
        onToggleAmoledMode={handleToggleAmoledMode}
        enable3DDepth={effective3D}
        onToggle3DDepth={(enabled) => void handleToggle3DDepth(enabled)}
        keepScreenAwake={keepScreenAwake}
        onToggleKeepScreenAwake={(enabled) => void handleToggleKeepScreenAwake(enabled)}
        notifTimerEnabled={notifTimerEnabled}
        onToggleNotifTimer={handleToggleNotifTimer}
        alarmTune={alarmTune}
        onChangeAlarmTune={(tune) => void handleChangeAlarmTune(tune)}
        breakAlarmTune={breakAlarmTune}
        onChangeBreakAlarmTune={(tune) => void handleChangeBreakAlarmTune(tune)}
        alarmVolume={alarmVolume}
        onChangeAlarmVolume={setAlarmVolume}
        onCommitAlarmVolume={(vol) => void handleCommitAlarmVolume(vol)}
        ambientSound={ambientSound}
        onChangeAmbientSound={(sound) => void handleChangeAmbientSound(sound)}
        ambientEnabled={ambientEnabled}
        onToggleAmbientEnabled={(enabled) => void handleToggleAmbientEnabled(enabled)}
        onDownloadBackup={handleDownloadBackup}
        onDownloadCsvReport={handleDownloadCsvReport}
        onExportExtraCopy={() => void handleExportExtraCopy()}
        onRestoreBackup={(file) => void handleRestoreBackup(file)}
        isRestoring={isRestoring}
        driveSyncStatus={driveSyncStatus}
        driveLastSyncedAt={driveLastSyncedAt}
        onSyncDriveNow={() => void runGoogleDriveSync('manual')}
        onOpenGetApp={() => {
          setSettingsModalOpen(false);
          setGetAppModalOpen(true);
        }}
      />

      {/* Lifetime Dynamic Indian Calendar Modal (Header 📅 Shortcut) */}
      {monthlyCalendarOpen && (
        <MonthlyCalendarModal
          selectedDate={selectedDate}
          dailyLogs={dailyLogs}
          mockTests={mockTests}
          customEvents={customEvents}
          onSaveCustomEvents={handleSaveCustomEvents}
          onSelectDateAndJump={(iso) => {
            setSelectedDate(iso);
            setActiveTab('daily');
            setRoutineExpanded(true);
          }}
          onClose={() => setMonthlyCalendarOpen(false)}
        />
      )}

      {/* Dual-Access Get App / Download APK Modal */}
      <GetAppModal
        open={getAppModalOpen}
        onClose={() => setGetAppModalOpen(false)}
        onOpenLandingPage={() => {
          setGetAppModalOpen(false);
          setActiveTab('download');
          setRoutineExpanded(true);
        }}
        onNotify={showToast}
      />

      {/* Study Partner & Invite Code Modal */}
      <StudyPartnerModal
        open={studyPartnerModalOpen}
        onClose={() => setStudyPartnerModalOpen(false)}
        user={user}
        studyStreak={studyStreak}
        onNotify={showToast}
      />

      {/* Strict Focus Lock Fullscreen Overlay */}
      {focusOverlayActive && activeBlockObj && !classMode?.active && !breakActive && (
        <FocusLockOverlay
          appTheme={appTheme}
          subjectName={activeBlockObj.subjectName}
          timeRangeLabel={`${formatTime12h(activeBlockObj.startMinutes)} – ${formatTime12h(activeBlockObj.endMinutes)}`}
          timerSecondsLeft={timerSecondsLeft}
          timerTotalSeconds={timerTotalSeconds}
          timerRunning={timerRunning}
          distractionAlerts={currentDailyLog?.distractionAlerts ?? 0}
          ambientSound={ambientSound}
          ambientEnabled={ambientEnabled}
          alarmVolume={alarmVolume}
          onChangeAmbientSound={(sound) => void handleChangeAmbientSound(sound)}
          onToggleAmbientEnabled={(enabled) => void handleToggleAmbientEnabled(enabled)}
          onChangeAlarmVolume={setAlarmVolume}
          onCommitAlarmVolume={(vol) => void handleCommitAlarmVolume(vol)}
          onToggleSoundMute={handleToggleSoundMute}
          onToggleTimer={() => setTimerRunningState(!timerRunning)}
          onFinishSubjectNow={() => void handleCompleteActiveBlockNow()}
          onExitFocusKeepRunning={exitStrictFocusLockCleanly}
          onEmergencyExit={() => {
            setTimerRunningState(false);
            exitStrictFocusLockCleanly();
          }}
        />
      )}

      {/* Friendly Study Check-In Modal (>10s return while background timer ran) */}
      {awayCheckInState?.open && (
        <AwayCheckInModal
          subjectName={awayCheckInState.subjectName}
          awayMs={awayCheckInState.awayMs}
          timerSecondsLeft={timerSecondsLeft}
          onKeepCounting={handleKeepCountingAway}
          onSubtractAwayTime={handleSubtractAwayTime}
        />
      )}

      {/* Daily Block Editor & Copy Modals */}
      {blockModalState.open && (
        <BlockEditorModal
          selectedDate={selectedDate}
          initialBlock={blockModalState.editing}
          onClose={() => setBlockModalState({ open: false, editing: null })}
          onSave={handleSaveBlockEditor}
        />
      )}

      {copyModalOpen && (
        <CopyScheduleModal
          sourceDate={selectedDate}
          onClose={() => setCopyModalOpen(false)}
          onCopyToDates={handleCopyScheduleToDates}
        />
      )}

      {/* Time's Up Auto-Alarm Pop-up Alert */}
      {alarmAlert?.open && (
        <AlarmAlertModal
          subjectName={alarmAlert.subjectName}
          durationMinutes={alarmAlert.durationMinutes}
          scorePercent={alarmAlert.scorePercent}
          onStopAlarm={() => {
            stopAlarmLoop();
            setAlarmAlert(null);
          }}
        />
      )}

      {/* 5-Minute Break Complete Pop-up Alert */}
      {breakFinishedAlert?.open && (
        <BreakFinishedModal
          subjectName={breakFinishedAlert.subjectName}
          onResumeStudy={handleEndBreakAndResume}
          onDismiss={() => {
            stopAlarmLoop();
            setBreakFinishedAlert(null);
          }}
        />
      )}

      {/* Weekly Grid & Assignments Modals */}
      {sessionModalState.open && (
        <SessionModal
          subjects={subjects}
          existingSessions={sessions}
          initialSession={sessionModalState.editing}
          defaultDayOfWeek={sessionModalState.defaultDay}
          defaultStartMinutes={sessionModalState.defaultStartMinutes}
          onClose={() => setSessionModalState((prev) => ({ ...prev, open: false }))}
          onSave={handleSaveSession}
          onDelete={
            sessionModalState.editing
              ? () => handleDeleteSession(sessionModalState.editing!)
              : undefined
          }
          onNeedSubject={() => {
            setSessionModalState((prev) => ({ ...prev, open: false }));
            setSubjectModalState({ open: true, editing: null });
          }}
        />
      )}

      {subjectModalState.open && (
        <SubjectModal
          initialSubject={subjectModalState.editing}
          onClose={() => setSubjectModalState({ open: false, editing: null })}
          onSave={handleSaveSubject}
        />
      )}

      {taskModalState.open && (
        <TaskModal
          subjects={subjects}
          initialTask={taskModalState.editing}
          onClose={() => setTaskModalState({ open: false, editing: null })}
          onSave={handleSaveTask}
          onNeedSubject={() => {
            setTaskModalState({ open: false, editing: null });
            setSubjectModalState({ open: true, editing: null });
          }}
        />
      )}
    </div>
  );
}
