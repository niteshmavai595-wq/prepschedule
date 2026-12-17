export type SubjectColor =
  | 'cobalt'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'violet'
  | 'teal'
  | 'slate'
  | 'indigo';

export type SessionType = 'Lecture' | 'Deep Study' | 'Lab' | 'Revision' | 'Exam Prep';

export type TaskPriority = 'High' | 'Normal' | 'Low';

export type WorkspaceTab =
  | 'daily'
  | 'syllabus'
  | 'vault'
  | 'calendar'
  | 'mocks'
  | 'weekly'
  | 'assignments'
  | 'download';

export interface LandingScreenshotItem {
  id: string;
  title: string;
  caption: string;
  imageUrl: string;
}

export interface AppDownloadStats {
  totalDownloads: number;
  apkUrl: string;
  version: string;
  screenshots: LandingScreenshotItem[];
}

export type AppThemeId =
  | 'scenic-himalayan-sunrise'
  | 'scenic-misty-forest'
  | 'scenic-cyber-city'
  | 'scenic-deep-space'
  | 'scenic-rainy-window'
  | 'scenic-stadium-floodlights'
  | '3d-tactile-glass'
  | 'dark-focus'
  | 'sunrise-energy'
  | 'minimal-light'
  | 'mission-2027'
  | 'midnight-hustle'
  | 'true-amoled'
  | 'forest-library'
  | 'paper-ink'
  | 'stadium-night';

export const SCENIC_THEME_IDS: AppThemeId[] = [
  'scenic-himalayan-sunrise',
  'scenic-misty-forest',
  'scenic-cyber-city',
  'scenic-deep-space',
  'scenic-rainy-window',
  'scenic-stadium-floodlights',
];

export const DARK_THEME_IDS: AppThemeId[] = [
  'scenic-himalayan-sunrise',
  'scenic-misty-forest',
  'scenic-cyber-city',
  'scenic-deep-space',
  'scenic-rainy-window',
  'scenic-stadium-floodlights',
  '3d-tactile-glass',
  'dark-focus',
  'mission-2027',
  'midnight-hustle',
  'true-amoled',
  'forest-library',
  'stadium-night',
];

export function isScenicThemeId(theme: AppThemeId): boolean {
  return SCENIC_THEME_IDS.includes(theme);
}

export const APP_THEMES: {
  id: AppThemeId;
  label: string;
  subtitle: string;
  swatchBg: string;
  swatchAccent: string;
  is3DGlass?: boolean;
  isScenic?: boolean;
}[] = [
  {
    id: 'scenic-himalayan-sunrise',
    label: '🏔️ Himalayan Sunrise (Mountains)',
    subtitle: 'Snow-capped peaks, golden sunrise sky, drifting clouds & warm frosted 3D glass',
    swatchBg: 'bg-gradient-to-b from-[#1e1b4b] via-[#c2410c] to-[#f59e0b]',
    swatchAccent: 'bg-amber-400',
    is3DGlass: true,
    isScenic: true,
  },
  {
    id: 'scenic-misty-forest',
    label: '🌲 Misty Pine Forest (Jungle)',
    subtitle: 'Deep emerald layered pines, morning mist, sunbeams & glass-and-wood 3D cards',
    swatchBg: 'bg-gradient-to-b from-[#064e3b] via-[#042f2e] to-[#022c22]',
    swatchAccent: 'bg-emerald-400',
    is3DGlass: true,
    isScenic: true,
  },
  {
    id: 'scenic-cyber-city',
    label: '🌃 Cyber Night City (Metro)',
    subtitle: 'Modern night skyline with glowing neon cyan & violet lights and 3D glass cards',
    swatchBg: 'bg-gradient-to-b from-[#090d26] via-[#1e1b4b] to-[#020617]',
    swatchAccent: 'bg-cyan-400',
    is3DGlass: true,
    isScenic: true,
  },
  {
    id: 'scenic-deep-space',
    label: '🌌 Deep Space Nebula (Galaxy)',
    subtitle: 'Twinkling starfield, cosmic nebula clouds & zero-gravity floating 3D cards',
    swatchBg: 'bg-gradient-to-br from-[#020617] via-[#311042] to-[#0f172a]',
    swatchAccent: 'bg-violet-400',
    is3DGlass: true,
    isScenic: true,
  },
  {
    id: 'scenic-rainy-window',
    label: '🌧️ Cozy Rainy Window',
    subtitle: 'Moody twilight sky with gentle animated rain streaks & warm amber 3D glass',
    swatchBg: 'bg-gradient-to-b from-[#0f172a] via-[#1e293b] to-[#172554]',
    swatchAccent: 'bg-amber-400',
    is3DGlass: true,
    isScenic: true,
  },
  {
    id: 'scenic-stadium-floodlights',
    label: '🏟️ Stadium Floodlights',
    subtitle: 'Night cricket turf with bright floodlight beams & crisp high-contrast 3D cards',
    swatchBg: 'bg-gradient-to-b from-[#020617] via-[#052e16] to-[#064e3b]',
    swatchAccent: 'bg-lime-400',
    is3DGlass: true,
    isScenic: true,
  },
  {
    id: '3d-tactile-glass',
    label: '3D Tactile & Glass Depth',
    subtitle: 'Deep navy 3D glass cards, push-down keys & gold/cyan dial',
    swatchBg: 'bg-gradient-to-br from-[#0b132b] via-[#1c2b59] to-[#0f172a]',
    swatchAccent: 'bg-amber-400',
    is3DGlass: true,
  },
  {
    id: 'dark-focus',
    label: 'Dark Focus Mode',
    subtitle: 'Sleek dark slate & blue',
    swatchBg: 'bg-slate-900',
    swatchAccent: 'bg-blue-500',
  },
  {
    id: 'sunrise-energy',
    label: 'Sunrise Energy',
    subtitle: 'Warm morning orange & amber',
    swatchBg: 'bg-amber-50',
    swatchAccent: 'bg-orange-600',
  },
  {
    id: 'minimal-light',
    label: 'Minimal Light',
    subtitle: 'Clean crisp white & indigo',
    swatchBg: 'bg-white',
    swatchAccent: 'bg-indigo-600',
  },
  {
    id: 'mission-2027',
    label: 'Mission 2027',
    subtitle: 'Royal Navy Blue & Gold Officer',
    swatchBg: 'bg-[#0b1b3a]',
    swatchAccent: 'bg-yellow-400',
  },
  {
    id: 'true-amoled',
    label: 'True Dark (AMOLED)',
    subtitle: 'Pure #000000 & #121212 battery-saving contrast',
    swatchBg: 'bg-black',
    swatchAccent: 'bg-indigo-500',
  },
  {
    id: 'midnight-hustle',
    label: 'Midnight Hustle',
    subtitle: 'Pure AMOLED Black & Electric Cyan',
    swatchBg: 'bg-black',
    swatchAccent: 'bg-cyan-400',
  },
  {
    id: 'forest-library',
    label: 'Forest Library',
    subtitle: 'Deep Emerald Green & Warm Cream',
    swatchBg: 'bg-emerald-950',
    swatchAccent: 'bg-emerald-400',
  },
  {
    id: 'paper-ink',
    label: 'Paper & Ink',
    subtitle: 'Warm Sepia Notebook & Dark Brown',
    swatchBg: 'bg-[#f3ead3]',
    swatchAccent: 'bg-[#7c3f16]',
  },
  {
    id: 'stadium-night',
    label: 'Stadium Night',
    subtitle: 'Cricket Turf Green & Floodlight White',
    swatchBg: 'bg-[#0b2413]',
    swatchAccent: 'bg-green-400',
  },
];

export function isValidAppThemeId(value: unknown): value is AppThemeId {
  return typeof value === 'string' && APP_THEMES.some((t) => t.id === value);
}

export type AlarmTuneId =
  | 'morning-breeze'
  | 'temple-bell'
  | 'soft-piano'
  | 'digital-pulse'
  | 'victory-fanfare'
  | 'loud-wakeup';

export const ALARM_TUNES: {
  id: AlarmTuneId;
  name: string;
  description: string;
  moodTag: string;
}[] = [
  {
    id: 'temple-bell',
    name: '🔔 Temple Bell / Singing Bowl',
    description: 'Deep, peaceful resonant bronze chime & singing bowl overtones for calm clarity',
    moodTag: 'Singing Bowl',
  },
  {
    id: 'morning-breeze',
    name: '🎹 Gentle Morning Chime',
    description: 'Calm, refreshing melodic bell chords to relax the mind after a study block',
    moodTag: 'Mind-Fresh',
  },
  {
    id: 'digital-pulse',
    name: '⏰ Classic Digital Beep',
    description: 'Crisp, clear digital study-timer pulse so your finished interval is unmistakable',
    moodTag: 'Classic Beep',
  },
  {
    id: 'victory-fanfare',
    name: '🎶 Victory Fanfare',
    description: 'Energetic celebratory chime for completing your target study block',
    moodTag: 'Fanfare',
  },
  {
    id: 'soft-piano',
    name: '🎹 Soft Piano Arpeggio',
    description: 'Gentle uplifting chord progression with warm harmonics',
    moodTag: 'Gentle Focus',
  },
  {
    id: 'loud-wakeup',
    name: '📢 Loud Wake-Up Alarm',
    description: 'High-clarity urgent dual-tone alarm so a completed timer is never missed',
    moodTag: 'High-Clarity',
  },
];

export function isValidAlarmTuneId(value: unknown): value is AlarmTuneId {
  return typeof value === 'string' && ALARM_TUNES.some((t) => t.id === value);
}

export type AmbientFocusSoundId =
  | 'none'
  | 'soft-rain'
  | 'brown-noise'
  | 'library-ambience'
  | 'flowing-river'
  | 'meditation-432hz';

export const AMBIENT_FOCUS_SOUNDS: {
  id: AmbientFocusSoundId;
  name: string;
  description: string;
  moodTag: string;
}[] = [
  {
    id: 'soft-rain',
    name: '🌧️ Gentle Rain',
    description: 'Gentle steady rain patter with warm twilight breeze to mask distractions',
    moodTag: 'Gentle Rain',
  },
  {
    id: 'brown-noise',
    name: '🤎 Brown Noise',
    description: 'Deep warm low-frequency acoustic blanket for intense reading & math focus',
    moodTag: 'Brown Noise',
  },
  {
    id: 'library-ambience',
    name: '📚 Library Ambience',
    description: 'Quiet study hall room warmth & subtle whisper-soft page rustle',
    moodTag: 'Library Hall',
  },
  {
    id: 'flowing-river',
    name: '🌊 Flowing River / Stream',
    description: 'Continuous soothing mountain river water flow synthesized 100% offline',
    moodTag: 'Water Flow',
  },
  {
    id: 'meditation-432hz',
    name: '🕉️ Deep Meditation Drone (432Hz)',
    description: 'Harmonic 432Hz pure resonance drone for deep memory & problem solving',
    moodTag: '432Hz Zen',
  },
  {
    id: 'none',
    name: '🔇 Silent (No Ambient Sound)',
    description: 'Study in pure silence and play only the completion alarm tune',
    moodTag: 'Silent',
  },
];

export function isValidAmbientFocusSoundId(value: unknown): value is AmbientFocusSoundId {
  return typeof value === 'string' && AMBIENT_FOCUS_SOUNDS.some((s) => s.id === value);
}

export interface DailyScheduleBlock {
  id: string;
  subjectName: string;
  startMinutes: number; // 0..1440
  endMinutes: number; // 0..1440
  timerMinutes: number; // 1..720
  color: SubjectColor;
  note: string;
}

export interface DayTemplate {
  id: string;
  ownerId: string;
  dateKey: string; // 'default' or 'YYYY-MM-DD'
  blocks: DailyScheduleBlock[];
}

export interface DailyLog {
  id: string;
  ownerId: string;
  date: string; // YYYY-MM-DD
  notes: string;
  completedBlockIds: string[];
  totalBlocks: number;
  completedCount: number;
  completedMinutes: number;
  totalScheduledMinutes: number;
  scorePercent: number;
  classMinutes?: number;
  catchUpMinutes?: number;
  distractionAlerts?: number;
}

export interface MockTestLog {
  id: string;
  ownerId: string;
  date: string; // YYYY-MM-DD
  enabled: boolean;
  examName: string;
  marksScored: number;
  totalMarks: number;
  percentage: number;
  timeTakenMinutes: number;
  weakTopics: string;
}

export interface Subject {
  id: string;
  ownerId: string;
  name: string;
  code: string;
  instructor: string;
  color: SubjectColor;
  weeklyTargetMinutes: number;
}

export interface StudySession {
  id: string;
  ownerId: string;
  subjectId: string;
  title: string;
  dayOfWeek: number;
  startMinutes: number;
  durationMinutes: number;
  sessionType: SessionType;
  location: string;
  notes: string;
  completed: boolean;
  focusMinutesLogged: number;
}

export interface StudyTask {
  id: string;
  ownerId: string;
  subjectId: string;
  title: string;
  dueDate: string;
  priority: TaskPriority;
  completed: boolean;
}

export type VaultFileType = 'pdf' | 'image' | 'video';
export type VaultStorageMode = 'firebase-storage' | 'indexeddb' | 'external-link';

export interface VaultFolder {
  id: string;
  ownerId: string;
  name: string;
  teacherName: string;
  color: SubjectColor;
  isStarter: boolean;
}

export interface VaultFile {
  id: string;
  ownerId: string;
  folderId: string;
  name: string;
  fileType: VaultFileType;
  mimeType: string;
  sizeBytes: number;
  url: string;
  storagePath: string;
  storageMode: VaultStorageMode;
  notes: string;
  uploadDate: string;
}

export const MAX_CLOUD_VAULT_BYTES = 5 * 1024 * 1024 * 1024; // 5.0 GB
export const MAX_VAULT_FILE_BYTES = 25 * 1024 * 1024; // 25 MB per file safety limit

export interface CustomCalendarEvent {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  type: 'exam' | 'holiday';
}

export interface VaultPinRecord {
  saltHex: string;
  hashHex: string;
  updatedAt: string;
}

export function sanitizePlainText(raw: string, maxLength: number): string {
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/\b(?:javascript|vbscript|data):/gi, '')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeTargetExamName(raw: unknown): string {
  return typeof raw === 'string' ? sanitizePlainText(raw, 80) : '';
}

export function sanitizeTargetExamDate(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  return /^20[2-8][0-9]-[0-9]{2}-[0-9]{2}$/.test(trimmed) ? trimmed : '';
}

export const STARTER_VAULT_FOLDERS: Omit<VaultFolder, 'ownerId'>[] = [
  {
    id: 'folder_maths_gagan_rakesh',
    name: 'Maths - Gagan Pratap / Rakesh Yadav',
    teacherName: 'Gagan Pratap Sir / Rakesh Yadav Sir',
    color: 'indigo',
    isStarter: true,
  },
  {
    id: 'folder_science_kajal',
    name: "General Science - Kajal Ma'am",
    teacherName: "Kajal Ma'am",
    color: 'emerald',
    isStarter: true,
  },
  {
    id: 'folder_ca_gaurav',
    name: 'Current Affairs - Kumar Gaurav Sir',
    teacherName: 'Kumar Gaurav Sir',
    color: 'amber',
    isStarter: true,
  },
  {
    id: 'folder_eng_reasoning',
    name: 'English & Reasoning',
    teacherName: 'Vocab, Grammar & Reasoning Practice',
    color: 'teal',
    isStarter: true,
  },
];

// Exact pre-loaded Default Daily Schedule requested by user
export const DEFAULT_DAILY_SCHEDULE: DailyScheduleBlock[] = [
  {
    id: 'blk_english_vocab',
    subjectName: 'English Vocab',
    startMinutes: 5 * 60 + 30, // 5:30 AM
    endMinutes: 6 * 60 + 30, // 6:30 AM
    timerMinutes: 60,
    color: 'teal',
    note: 'Idioms, synonyms, root words & editorial reading',
  },
  {
    id: 'blk_biology',
    subjectName: 'Biology',
    startMinutes: 6 * 60 + 30, // 6:30 AM
    endMinutes: 7 * 60 + 30, // 7:30 AM
    timerMinutes: 60,
    color: 'emerald',
    note: 'NCERT concepts, diagrams & quick recall',
  },
  {
    id: 'blk_physics',
    subjectName: 'Physics',
    startMinutes: 8 * 60, // 8:00 AM
    endMinutes: 9 * 60, // 9:00 AM
    timerMinutes: 60,
    color: 'cobalt',
    note: 'Core formulas, derivations & numericals',
  },
  {
    id: 'blk_chemistry',
    subjectName: 'Chemistry',
    startMinutes: 9 * 60, // 9:00 AM
    endMinutes: 10 * 60, // 10:00 AM
    timerMinutes: 60,
    color: 'violet',
    note: 'Reactions, periodic trends & equations',
  },
  {
    id: 'blk_advance_maths',
    subjectName: 'Advance Maths',
    startMinutes: 11 * 60 + 10, // 11:10 AM
    endMinutes: 14 * 60 + 30, // 2:30 PM
    timerMinutes: 200,
    color: 'indigo',
    note: 'Geometry, trigonometry, algebra & mensuration drills',
  },
  {
    id: 'blk_reasoning',
    subjectName: 'Reasoning',
    startMinutes: 14 * 60 + 35, // 2:35 PM
    endMinutes: 16 * 60, // 4:00 PM
    timerMinutes: 85,
    color: 'amber',
    note: 'Logical puzzles, series & timed accuracy sets',
  },
  {
    id: 'blk_arithmetic_maths',
    subjectName: 'Arithmetic Maths',
    startMinutes: 16 * 60, // 4:00 PM
    endMinutes: 19 * 60, // 7:00 PM
    timerMinutes: 180,
    color: 'rose',
    note: 'Ratio, percentage, time-work & speed-distance practice',
  },
];

export const DAYS_OF_WEEK = [
  { index: 0, short: 'Mon', full: 'Monday' },
  { index: 1, short: 'Tue', full: 'Tuesday' },
  { index: 2, short: 'Wed', full: 'Wednesday' },
  { index: 3, short: 'Thu', full: 'Thursday' },
  { index: 4, short: 'Fri', full: 'Friday' },
  { index: 5, short: 'Sat', full: 'Saturday' },
  { index: 6, short: 'Sun', full: 'Sunday' },
] as const;

export const SESSION_TYPES: SessionType[] = [
  'Lecture',
  'Deep Study',
  'Lab',
  'Revision',
  'Exam Prep',
];

export const TASK_PRIORITIES: TaskPriority[] = ['High', 'Normal', 'Low'];

export const SUBJECT_COLORS: {
  id: SubjectColor;
  label: string;
  swatch: string;
  surface: string;
  border: string;
  text: string;
  muted: string;
  bar: string;
}[] = [
  {
    id: 'cobalt',
    label: 'Cobalt',
    swatch: 'bg-blue-600 dark:bg-blue-500',
    surface: 'bg-blue-50/90 hover:bg-blue-100/75 dark:bg-blue-950/50 dark:hover:bg-blue-900/55',
    border: 'border-blue-200 dark:border-blue-800/80',
    text: 'text-blue-950 dark:text-blue-50',
    muted: 'text-blue-700 dark:text-blue-300',
    bar: 'bg-blue-600 dark:bg-blue-500',
  },
  {
    id: 'emerald',
    label: 'Sage',
    swatch: 'bg-emerald-600 dark:bg-emerald-500',
    surface: 'bg-emerald-50/90 hover:bg-emerald-100/75 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/55',
    border: 'border-emerald-200 dark:border-emerald-800/80',
    text: 'text-emerald-950 dark:text-emerald-50',
    muted: 'text-emerald-700 dark:text-emerald-300',
    bar: 'bg-emerald-600 dark:bg-emerald-500',
  },
  {
    id: 'amber',
    label: 'Ochre',
    swatch: 'bg-amber-600 dark:bg-amber-500',
    surface: 'bg-amber-50/90 hover:bg-amber-100/75 dark:bg-amber-950/45 dark:hover:bg-amber-900/50',
    border: 'border-amber-200 dark:border-amber-800/80',
    text: 'text-amber-950 dark:text-amber-50',
    muted: 'text-amber-800 dark:text-amber-300',
    bar: 'bg-amber-600 dark:bg-amber-500',
  },
  {
    id: 'rose',
    label: 'Crimson',
    swatch: 'bg-rose-600 dark:bg-rose-500',
    surface: 'bg-rose-50/90 hover:bg-rose-100/75 dark:bg-rose-950/45 dark:hover:bg-rose-900/50',
    border: 'border-rose-200 dark:border-rose-800/80',
    text: 'text-rose-950 dark:text-rose-50',
    muted: 'text-rose-700 dark:text-rose-300',
    bar: 'bg-rose-600 dark:bg-rose-500',
  },
  {
    id: 'violet',
    label: 'Plum',
    swatch: 'bg-violet-600 dark:bg-violet-500',
    surface: 'bg-violet-50/90 hover:bg-violet-100/75 dark:bg-violet-950/50 dark:hover:bg-violet-900/55',
    border: 'border-violet-200 dark:border-violet-800/80',
    text: 'text-violet-950 dark:text-violet-50',
    muted: 'text-violet-700 dark:text-violet-300',
    bar: 'bg-violet-600 dark:bg-violet-500',
  },
  {
    id: 'teal',
    label: 'Teal',
    swatch: 'bg-teal-600 dark:bg-teal-500',
    surface: 'bg-teal-50/90 hover:bg-teal-100/75 dark:bg-teal-950/50 dark:hover:bg-teal-900/55',
    border: 'border-teal-200 dark:border-teal-800/80',
    text: 'text-teal-950 dark:text-teal-50',
    muted: 'text-teal-700 dark:text-teal-300',
    bar: 'bg-teal-600 dark:bg-teal-500',
  },
  {
    id: 'indigo',
    label: 'Indigo',
    swatch: 'bg-indigo-600 dark:bg-indigo-500',
    surface: 'bg-indigo-50/90 hover:bg-indigo-100/75 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/55',
    border: 'border-indigo-200 dark:border-indigo-800/80',
    text: 'text-indigo-950 dark:text-indigo-50',
    muted: 'text-indigo-700 dark:text-indigo-300',
    bar: 'bg-indigo-600 dark:bg-indigo-500',
  },
  {
    id: 'slate',
    label: 'Graphite',
    swatch: 'bg-slate-600 dark:bg-slate-400',
    surface: 'bg-slate-100/90 hover:bg-slate-200/70 dark:bg-slate-800/80 dark:hover:bg-slate-800',
    border: 'border-slate-300 dark:border-slate-700',
    text: 'text-slate-900 dark:text-slate-100',
    muted: 'text-slate-600 dark:text-slate-300',
    bar: 'bg-slate-600 dark:bg-slate-400',
  },
];

export function getColorTheme(color: SubjectColor | undefined) {
  return SUBJECT_COLORS.find((c) => c.id === color) ?? SUBJECT_COLORS[0];
}

export function formatMinutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(1440, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function getTodayMondayIndex(): number {
  const jsDay = new Date().getDay();
  return jsDay === 0 ? 6 : jsDay - 1;
}

export function getWeekDates(): string[] {
  const now = new Date();
  const mondayOffset = getTodayMondayIndex();
  const monday = new Date(now);
  monday.setDate(now.getDate() - mondayOffset);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  });
}

export function getIsoDateOffset(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function sanitizeDailyBlocks(blocks: DailyScheduleBlock[]): DailyScheduleBlock[] {
  return blocks
    .slice(0, 24)
    .map((b, idx) => {
      const startMinutes = Math.max(0, Math.min(1410, Math.round(b.startMinutes)));
      const endMinutes = Math.max(startMinutes + 5, Math.min(1440, Math.round(b.endMinutes)));
      const timerMinutes = Math.max(1, Math.min(720, Math.round(b.timerMinutes || endMinutes - startMinutes)));
      return {
        id: (b.id || `blk_${Date.now()}_${idx}`).replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 64) || `blk_${idx}`,
        subjectName: sanitizePlainText(b.subjectName || 'Study Block', 100) || 'Study Block',
        startMinutes,
        endMinutes,
        timerMinutes,
        color: SUBJECT_COLORS.some((c) => c.id === b.color) ? b.color : 'cobalt',
        note: sanitizePlainText(b.note || '', 200),
      };
    })
    .sort((a, b) => a.startMinutes - b.startMinutes);
}

export function sanitizeQuickPins(pins: string[]): string[] {
  return pins
    .map((p) => sanitizePlainText(p, 120))
    .filter((p) => p.length > 0)
    .slice(0, 5);
}

export function sanitizeSubjectInput(input: {
  name: string;
  code: string;
  instructor: string;
  color: SubjectColor;
  weeklyTargetMinutes: number;
}) {
  return {
    name: sanitizePlainText(input.name, 80),
    code: sanitizePlainText(input.code, 24),
    instructor: sanitizePlainText(input.instructor, 80),
    color: SUBJECT_COLORS.some((c) => c.id === input.color) ? input.color : ('cobalt' as SubjectColor),
    weeklyTargetMinutes: Math.max(0, Math.min(3600, Math.round(input.weeklyTargetMinutes))),
  };
}

export function sanitizeSessionInput(input: {
  subjectId: string;
  title: string;
  dayOfWeek: number;
  startMinutes: number;
  durationMinutes: number;
  sessionType: SessionType;
  location: string;
  notes: string;
  completed: boolean;
}) {
  return {
    subjectId: input.subjectId.trim().slice(0, 128),
    title: sanitizePlainText(input.title, 120),
    dayOfWeek: Math.max(0, Math.min(6, Math.round(input.dayOfWeek))),
    startMinutes: Math.max(300, Math.min(1380, Math.round(input.startMinutes))),
    durationMinutes: Math.max(15, Math.min(480, Math.round(input.durationMinutes))),
    sessionType: SESSION_TYPES.includes(input.sessionType) ? input.sessionType : ('Deep Study' as SessionType),
    location: sanitizePlainText(input.location, 80),
    notes: sanitizePlainText(input.notes, 400),
    completed: Boolean(input.completed),
  };
}

export function sanitizeTaskInput(input: {
  subjectId: string;
  title: string;
  dueDate: string;
  priority: TaskPriority;
  completed: boolean;
}) {
  const validDate = /^20[2-8][0-9]-[0-9]{2}-[0-9]{2}$/.test(input.dueDate)
    ? input.dueDate
    : getIsoDateOffset(3);
  return {
    subjectId: input.subjectId.trim().slice(0, 128),
    title: sanitizePlainText(input.title, 140),
    dueDate: validDate,
    priority: TASK_PRIORITIES.includes(input.priority) ? input.priority : ('Normal' as TaskPriority),
    completed: Boolean(input.completed),
  };
}

export function createSampleDataset(ownerId: string): {
  subjects: Subject[];
  sessions: StudySession[];
  tasks: StudyTask[];
} {
  const subjects: Subject[] = [
    {
      id: 'sub_maths',
      ownerId,
      name: 'Advance & Arithmetic Maths',
      code: 'MATH',
      instructor: 'Self-Study Track',
      color: 'indigo',
      weeklyTargetMinutes: 2660,
    },
    {
      id: 'sub_science',
      ownerId,
      name: 'Physics, Chemistry & Biology',
      code: 'SCI',
      instructor: 'Core Sciences',
      color: 'cobalt',
      weeklyTargetMinutes: 1260,
    },
    {
      id: 'sub_aptitude',
      ownerId,
      name: 'English Vocab & Reasoning',
      code: 'APT',
      instructor: 'Daily Drills',
      color: 'amber',
      weeklyTargetMinutes: 1015,
    },
  ];

  const sessions: StudySession[] = [
    {
      id: 'sess_vocab_mon',
      ownerId,
      subjectId: 'sub_aptitude',
      title: 'English Vocab',
      dayOfWeek: 0,
      startMinutes: 330,
      durationMinutes: 60,
      sessionType: 'Deep Study',
      location: 'Study Desk',
      notes: 'Idioms, synonyms, and reading comprehension.',
      completed: false,
      focusMinutesLogged: 0,
    },
    {
      id: 'sess_bio_mon',
      ownerId,
      subjectId: 'sub_science',
      title: 'Biology',
      dayOfWeek: 0,
      startMinutes: 390,
      durationMinutes: 60,
      sessionType: 'Deep Study',
      location: 'Study Desk',
      notes: 'NCERT revision and diagram recall.',
      completed: false,
      focusMinutesLogged: 0,
    },
    {
      id: 'sess_phy_mon',
      ownerId,
      subjectId: 'sub_science',
      title: 'Physics',
      dayOfWeek: 0,
      startMinutes: 480,
      durationMinutes: 60,
      sessionType: 'Deep Study',
      location: 'Study Desk',
      notes: 'Mechanics and optics numericals.',
      completed: false,
      focusMinutesLogged: 0,
    },
    {
      id: 'sess_advmath_mon',
      ownerId,
      subjectId: 'sub_maths',
      title: 'Advance Maths',
      dayOfWeek: 0,
      startMinutes: 670,
      durationMinutes: 200,
      sessionType: 'Deep Study',
      location: 'Study Desk',
      notes: 'Trigonometry and geometry set.',
      completed: false,
      focusMinutesLogged: 0,
    },
    {
      id: 'sess_sun_mock',
      ownerId,
      subjectId: 'sub_maths',
      title: 'Sunday Revision',
      dayOfWeek: 6,
      startMinutes: 540,
      durationMinutes: 180,
      sessionType: 'Exam Prep',
      location: 'Mock Exam Desk',
      notes: 'Full-length Sunday revision and error analysis.',
      completed: false,
      focusMinutesLogged: 0,
    },
  ];

  const tasks: StudyTask[] = [
    {
      id: 'task_sunday_mock',
      ownerId,
      subjectId: 'sub_maths',
      title: 'Sunday Full-Length Mock Test & Error Log',
      dueDate: getIsoDateOffset(4),
      priority: 'High',
      completed: false,
    },
    {
      id: 'task_vocab_deck',
      ownerId,
      subjectId: 'sub_aptitude',
      title: 'Revise 150 High-Frequency Vocab Words',
      dueDate: getIsoDateOffset(6),
      priority: 'Normal',
      completed: false,
    },
  ];

  return { subjects, sessions, tasks };
}

const VALID_DOC_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;
const VALID_DATE_KEY_REGEX = /^(default|20[2-8][0-9]-[0-9]{2}-[0-9]{2})$/;
const VALID_DATE_ISO_REGEX = /^20[2-8][0-9]-[0-9]{2}-[0-9]{2}$/;

export function toValidFirestoreId(raw: unknown, fallbackPrefix = 'item', idx = 0): string {
  const cleaned =
    typeof raw === 'string' ? raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128) : '';
  if (cleaned.length >= 1 && VALID_DOC_ID_REGEX.test(cleaned)) {
    return cleaned;
  }
  return `${fallbackPrefix}_${idx}`;
}

export function sanitizeCustomCalendarEvent(
  raw: unknown,
  idx = 0,
): CustomCalendarEvent | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Record<string, unknown>;
  const date = typeof d.date === 'string' ? d.date.trim() : '';
  const title = typeof d.title === 'string' ? sanitizePlainText(d.title, 100) : '';
  if (!VALID_DATE_ISO_REGEX.test(date) || !title) return null;
  return {
    id: toValidFirestoreId(d.id, 'evt', idx).slice(0, 64),
    date,
    title,
    type: d.type === 'holiday' ? 'holiday' : 'exam',
  };
}

export function normalizeCustomCalendarEvents(raw: unknown): CustomCalendarEvent[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const clean: CustomCalendarEvent[] = [];
  raw.forEach((item, idx) => {
    const ev = sanitizeCustomCalendarEvent(item, idx);
    if (ev && !seen.has(ev.id)) {
      seen.add(ev.id);
      clean.push(ev);
    }
  });
  return clean.slice(0, 100);
}

export function normalizeScheduleBlock(
  raw: unknown,
  idx: number,
): DailyScheduleBlock | null {
  if (!raw || typeof raw !== 'object') return null;
  const b = raw as Record<string, unknown>;
  const rawStart = typeof b.startMinutes === 'number' && Number.isFinite(b.startMinutes)
    ? b.startMinutes
    : 360 + idx * 60;
  const startMinutes = Math.max(0, Math.min(1410, Math.round(rawStart)));
  const rawEnd = typeof b.endMinutes === 'number' && Number.isFinite(b.endMinutes)
    ? b.endMinutes
    : startMinutes + 60;
  const endMinutes = Math.max(startMinutes + 5, Math.min(1440, Math.round(rawEnd)));
  const rawTimer = typeof b.timerMinutes === 'number' && Number.isFinite(b.timerMinutes)
    ? b.timerMinutes
    : endMinutes - startMinutes;
  const timerMinutes = Math.max(1, Math.min(720, Math.round(rawTimer)));
  const color = SUBJECT_COLORS.some((c) => c.id === b.color)
    ? (b.color as SubjectColor)
    : 'cobalt';
  const subjectName =
    typeof b.subjectName === 'string' && sanitizePlainText(b.subjectName, 100).length > 0
      ? sanitizePlainText(b.subjectName, 100)
      : 'Study Block';
  const note = typeof b.note === 'string' ? sanitizePlainText(b.note, 200) : '';
  const id =
    typeof b.id === 'string'
      ? b.id.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 64) || `blk_${idx}`
      : `blk_${idx}`;

  return {
    id,
    subjectName,
    startMinutes,
    endMinutes,
    timerMinutes,
    color,
    note,
  };
}

export function normalizeDayTemplate(
  id: string,
  raw: unknown,
  fallbackOwnerId: string,
  dateKeyOverride?: string,
): DayTemplate | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Record<string, unknown>;
  const candidateDateKey =
    typeof d.dateKey === 'string'
      ? d.dateKey.trim()
      : typeof dateKeyOverride === 'string'
        ? dateKeyOverride.trim()
        : '';
  if (!VALID_DATE_KEY_REGEX.test(candidateDateKey)) return null;

  const rawBlocks = Array.isArray(d.blocks) ? d.blocks : [];
  const normalizedBlocks = sanitizeDailyBlocks(
    rawBlocks
      .map((blk, idx) => normalizeScheduleBlock(blk, idx))
      .filter((blk): blk is DailyScheduleBlock => blk !== null),
  );

  return {
    id: toValidFirestoreId(d.id ?? id, 'tpl'),
    ownerId: typeof d.ownerId === 'string' && d.ownerId.trim() ? d.ownerId : fallbackOwnerId,
    dateKey: candidateDateKey,
    blocks: normalizedBlocks,
  };
}

export function normalizeDailyLog(
  id: string,
  raw: unknown,
  fallbackOwnerId: string,
  dateOverride?: string,
): DailyLog | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Record<string, unknown>;
  const candidateDate =
    typeof d.date === 'string'
      ? d.date.trim()
      : typeof dateOverride === 'string'
        ? dateOverride.trim()
        : '';
  if (!VALID_DATE_ISO_REGEX.test(candidateDate)) return null;

  const completedBlockIds = Array.isArray(d.completedBlockIds)
    ? Array.from(
        new Set(
          d.completedBlockIds
            .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
            .map((x) => x.trim().slice(0, 64)),
        ),
      ).slice(0, 30)
    : [];

  const completedCount =
    typeof d.completedCount === 'number' && Number.isFinite(d.completedCount)
      ? Math.max(0, Math.min(30, Math.round(d.completedCount)))
      : completedBlockIds.length;
  const totalBlocks =
    typeof d.totalBlocks === 'number' && Number.isFinite(d.totalBlocks)
      ? Math.max(completedCount, Math.min(30, Math.round(d.totalBlocks)))
      : Math.max(completedCount, DEFAULT_DAILY_SCHEDULE.length);
  const completedMinutes =
    typeof d.completedMinutes === 'number' && Number.isFinite(d.completedMinutes)
      ? Math.max(0, Math.min(1440, Math.round(d.completedMinutes)))
      : 0;
  const totalScheduledMinutes =
    typeof d.totalScheduledMinutes === 'number' && Number.isFinite(d.totalScheduledMinutes)
      ? Math.max(0, Math.min(1440, Math.round(d.totalScheduledMinutes)))
      : 0;
  const scorePercent =
    typeof d.scorePercent === 'number' && Number.isFinite(d.scorePercent)
      ? Math.max(0, Math.min(100, Math.round(d.scorePercent)))
      : totalBlocks > 0
        ? Math.min(100, Math.round((completedCount / totalBlocks) * 100))
        : 0;

  const classMinutes =
    typeof d.classMinutes === 'number' && Number.isFinite(d.classMinutes)
      ? Math.max(0, Math.min(1440, Math.round(d.classMinutes)))
      : 0;
  const catchUpMinutes =
    typeof d.catchUpMinutes === 'number' && Number.isFinite(d.catchUpMinutes)
      ? Math.max(0, Math.min(1440, Math.round(d.catchUpMinutes)))
      : 0;
  const distractionAlerts =
    typeof d.distractionAlerts === 'number' && Number.isFinite(d.distractionAlerts)
      ? Math.max(0, Math.min(500, Math.round(d.distractionAlerts)))
      : 0;

  return {
    id: toValidFirestoreId(d.id ?? id, 'log'),
    ownerId: typeof d.ownerId === 'string' && d.ownerId.trim() ? d.ownerId : fallbackOwnerId,
    date: candidateDate,
    notes: typeof d.notes === 'string' ? sanitizePlainText(d.notes, 2000) : '',
    completedBlockIds,
    totalBlocks,
    completedCount,
    completedMinutes,
    totalScheduledMinutes,
    scorePercent,
    classMinutes,
    catchUpMinutes,
    distractionAlerts,
  };
}

export function normalizeMockTestLog(
  id: string,
  raw: unknown,
  fallbackOwnerId: string,
  dateOverride?: string,
): MockTestLog | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Record<string, unknown>;
  const candidateDate =
    typeof d.date === 'string'
      ? d.date.trim()
      : typeof dateOverride === 'string'
        ? dateOverride.trim()
        : '';
  if (!VALID_DATE_ISO_REGEX.test(candidateDate)) return null;

  const totalMarks =
    typeof d.totalMarks === 'number' && Number.isFinite(d.totalMarks)
      ? Math.max(1, Math.min(10000, d.totalMarks))
      : 100;
  const marksScored =
    typeof d.marksScored === 'number' && Number.isFinite(d.marksScored)
      ? Math.max(0, Math.min(10000, d.marksScored))
      : 0;
  const percentage =
    typeof d.percentage === 'number' && Number.isFinite(d.percentage)
      ? Math.max(0, Math.min(100, Math.round(d.percentage * 10) / 10))
      : Math.max(0, Math.min(100, Math.round((marksScored / totalMarks) * 1000) / 10));

  return {
    id: toValidFirestoreId(d.id ?? id, 'mock'),
    ownerId: typeof d.ownerId === 'string' && d.ownerId.trim() ? d.ownerId : fallbackOwnerId,
    date: candidateDate,
    enabled: Boolean(d.enabled),
    examName: typeof d.examName === 'string' ? sanitizePlainText(d.examName, 100) : '',
    marksScored,
    totalMarks,
    percentage,
    timeTakenMinutes:
      typeof d.timeTakenMinutes === 'number' && Number.isFinite(d.timeTakenMinutes)
        ? Math.max(0, Math.min(600, Math.round(d.timeTakenMinutes)))
        : 0,
    weakTopics: typeof d.weakTopics === 'string' ? sanitizePlainText(d.weakTopics, 600) : '',
  };
}

export function normalizeSubject(
  id: string,
  raw: unknown,
  fallbackOwnerId: string,
): Subject | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Record<string, unknown>;
  const name = typeof d.name === 'string' ? d.name.trim().slice(0, 80) : '';
  if (!name) return null;
  const clean = sanitizeSubjectInput({
    name,
    code: typeof d.code === 'string' ? d.code : '',
    instructor: typeof d.instructor === 'string' ? d.instructor : '',
    color: SUBJECT_COLORS.some((c) => c.id === d.color)
      ? (d.color as SubjectColor)
      : 'cobalt',
    weeklyTargetMinutes:
      typeof d.weeklyTargetMinutes === 'number' && Number.isFinite(d.weeklyTargetMinutes)
        ? d.weeklyTargetMinutes
        : 300,
  });
  return {
    id: toValidFirestoreId(d.id ?? id, 'sub'),
    ownerId: typeof d.ownerId === 'string' && d.ownerId.trim() ? d.ownerId : fallbackOwnerId,
    ...clean,
  };
}

export function normalizeStudySession(
  id: string,
  raw: unknown,
  fallbackOwnerId: string,
): StudySession | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Record<string, unknown>;
  const title = typeof d.title === 'string' ? d.title.trim().slice(0, 120) : '';
  const subjectId = typeof d.subjectId === 'string' ? d.subjectId.trim() : '';
  if (!title || !subjectId) return null;

  const clean = sanitizeSessionInput({
    subjectId,
    title,
    dayOfWeek:
      typeof d.dayOfWeek === 'number' && Number.isFinite(d.dayOfWeek) ? d.dayOfWeek : 0,
    startMinutes:
      typeof d.startMinutes === 'number' && Number.isFinite(d.startMinutes)
        ? d.startMinutes
        : 540,
    durationMinutes:
      typeof d.durationMinutes === 'number' && Number.isFinite(d.durationMinutes)
        ? d.durationMinutes
        : 60,
    sessionType: SESSION_TYPES.includes(d.sessionType as SessionType)
      ? (d.sessionType as SessionType)
      : 'Deep Study',
    location: typeof d.location === 'string' ? d.location : '',
    notes: typeof d.notes === 'string' ? d.notes : '',
    completed: Boolean(d.completed),
  });

  return {
    id: toValidFirestoreId(d.id ?? id, 'sess'),
    ownerId: typeof d.ownerId === 'string' && d.ownerId.trim() ? d.ownerId : fallbackOwnerId,
    ...clean,
    focusMinutesLogged:
      typeof d.focusMinutesLogged === 'number' && Number.isFinite(d.focusMinutesLogged)
        ? Math.max(0, Math.min(100000, Math.round(d.focusMinutesLogged)))
        : 0,
  };
}

export function normalizeStudyTask(
  id: string,
  raw: unknown,
  fallbackOwnerId: string,
): StudyTask | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Record<string, unknown>;
  const title = typeof d.title === 'string' ? d.title.trim().slice(0, 140) : '';
  const subjectId = typeof d.subjectId === 'string' ? d.subjectId.trim() : '';
  if (!title || !subjectId) return null;

  const clean = sanitizeTaskInput({
    subjectId,
    title,
    dueDate: typeof d.dueDate === 'string' ? d.dueDate : getIsoDateOffset(3),
    priority: TASK_PRIORITIES.includes(d.priority as TaskPriority)
      ? (d.priority as TaskPriority)
      : 'Normal',
    completed: Boolean(d.completed),
  });

  return {
    id: toValidFirestoreId(d.id ?? id, 'task'),
    ownerId: typeof d.ownerId === 'string' && d.ownerId.trim() ? d.ownerId : fallbackOwnerId,
    ...clean,
  };
}

export function formatVaultBytes(bytes: number): string {
  const safe = Math.max(0, Number.isFinite(bytes) ? bytes : 0);
  if (safe < 1024) return `${Math.round(safe)} B`;
  const kb = safe / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(mb >= 100 ? 0 : 1)} MB`;
  const gb = mb / 1024;
  return `${gb.toFixed(2)} GB`;
}

export function sanitizeSafeHttpUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString().slice(0, 1200);
    }
  } catch {
    return '';
  }
  return '';
}

export function extractYouTubeEmbedUrl(rawUrl: string): string | null {
  const safeUrl = sanitizeSafeHttpUrl(rawUrl);
  if (!safeUrl) return null;
  try {
    const parsed = new URL(safeUrl);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    let videoId = '';
    if (host === 'youtu.be') {
      videoId = parsed.pathname.split('/').filter(Boolean)[0] ?? '';
    } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      if (parsed.pathname === '/watch') {
        videoId = parsed.searchParams.get('v') ?? '';
      } else if (
        parsed.pathname.startsWith('/embed/') ||
        parsed.pathname.startsWith('/live/') ||
        parsed.pathname.startsWith('/shorts/')
      ) {
        videoId = parsed.pathname.split('/').filter(Boolean)[1] ?? '';
      }
    }
    if (/^[a-zA-Z0-9_\-]{6,20}$/.test(videoId)) {
      return `https://www.youtube-nocookie.com/embed/${videoId}`;
    }
  } catch {
    return null;
  }
  return null;
}

export function sanitizeVaultFolderInput(input: {
  name: string;
  teacherName: string;
  color: SubjectColor;
}) {
  return {
    name: sanitizePlainText(input.name, 100) || 'Study Folder',
    teacherName: sanitizePlainText(input.teacherName, 100),
    color: SUBJECT_COLORS.some((c) => c.id === input.color) ? input.color : ('indigo' as SubjectColor),
  };
}

export function normalizeVaultFolder(
  id: string,
  raw: unknown,
  fallbackOwnerId: string,
): VaultFolder | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Record<string, unknown>;
  const name = typeof d.name === 'string' ? d.name.trim().slice(0, 100) : '';
  if (!name) return null;
  const clean = sanitizeVaultFolderInput({
    name,
    teacherName: typeof d.teacherName === 'string' ? d.teacherName : '',
    color: SUBJECT_COLORS.some((c) => c.id === d.color) ? (d.color as SubjectColor) : 'indigo',
  });
  return {
    id: toValidFirestoreId(d.id ?? id, 'folder'),
    ownerId: typeof d.ownerId === 'string' && d.ownerId.trim() ? d.ownerId : fallbackOwnerId,
    ...clean,
    isStarter: Boolean(d.isStarter),
  };
}

export function normalizeVaultFile(
  id: string,
  raw: unknown,
  fallbackOwnerId: string,
): VaultFile | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Record<string, unknown>;
  const name = typeof d.name === 'string' ? sanitizePlainText(d.name, 160) : '';
  const folderId = typeof d.folderId === 'string' ? toValidFirestoreId(d.folderId, 'folder') : '';
  if (!name || !folderId) return null;
  const fileType: VaultFileType =
    d.fileType === 'pdf' || d.fileType === 'image' || d.fileType === 'video'
      ? d.fileType
      : 'pdf';
  const storageMode: VaultStorageMode =
    d.storageMode === 'firebase-storage' ||
    d.storageMode === 'indexeddb' ||
    d.storageMode === 'external-link'
      ? d.storageMode
      : 'indexeddb';
  const rawUrl = typeof d.url === 'string' ? d.url : '';
  const safeUrl = rawUrl ? sanitizeSafeHttpUrl(rawUrl) : '';
  const uploadDate =
    typeof d.uploadDate === 'string' && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(d.uploadDate)
      ? d.uploadDate
      : getIsoDateOffset(0);

  return {
    id: toValidFirestoreId(d.id ?? id, 'vfile'),
    ownerId: typeof d.ownerId === 'string' && d.ownerId.trim() ? d.ownerId : fallbackOwnerId,
    folderId,
    name,
    fileType,
    mimeType:
      typeof d.mimeType === 'string' && d.mimeType.trim()
        ? sanitizePlainText(d.mimeType, 100)
        : 'application/octet-stream',
    sizeBytes:
      typeof d.sizeBytes === 'number' && Number.isFinite(d.sizeBytes)
        ? Math.max(0, Math.min(MAX_CLOUD_VAULT_BYTES, Math.round(d.sizeBytes)))
        : 0,
    url: safeUrl,
    storagePath: typeof d.storagePath === 'string' ? sanitizePlainText(d.storagePath, 400) : '',
    storageMode,
    notes: typeof d.notes === 'string' ? sanitizePlainText(d.notes, 600) : '',
    uploadDate,
  };
}

// --- Complete Paid Batch Syllabus & Revision Counter (3-7-21 Spaced Revision) ---
export type SyllabusSubjectId = 'maths' | 'reasoning' | 'english';

export interface SyllabusTopic {
  id: string;
  ownerId: string;
  subject: SyllabusSubjectId;
  teacherName: string;
  title: string;
  orderIndex: number;
  isCustom: boolean;
  classCompleted: boolean;
  classNotes: string;
  revisionCount: number;
  lastRevisedDate: string; // '' or 'YYYY-MM-DD'
  completedDate: string; // '' or 'YYYY-MM-DD'
}

export const SYLLABUS_SUBJECT_META: Record<
  SyllabusSubjectId,
  { label: string; teacherName: string; color: SubjectColor }
> = {
  maths: {
    label: 'Maths',
    teacherName: 'Rakesh Yadav Sir',
    color: 'indigo',
  },
  reasoning: {
    label: 'Reasoning',
    teacherName: 'Piyush Varshney Sir',
    color: 'emerald',
  },
  english: {
    label: 'English',
    teacherName: 'Jaideep Sir',
    color: 'amber',
  },
};

export const STARTER_SYLLABUS_CHAPTERS: Record<SyllabusSubjectId, string[]> = {
  maths: [
    'Percentage',
    'Profit & Loss',
    'Discount',
    'Simple Interest (SI)',
    'Compound Interest (CI)',
    'Ratio & Proportion',
    'Mixture & Alligation',
    'Partnership',
    'Average',
    'Time & Work',
    'Pipe & Cistern',
    'Time Speed & Distance',
    'Boat & Stream',
    'Train',
    'Number System',
    'LCM & HCF',
    'Simplification',
    'Algebra',
    'Trigonometry',
    'Height & Distance',
    'Geometry',
    'Mensuration (2D & 3D)',
    'Coordinate Geometry',
    'Data Interpretation (DI)',
  ],
  reasoning: [
    'Alphabet Test',
    'Coding-Decoding',
    'Analogy',
    'Classification (Odd One Out)',
    'Number & Letter Series',
    'Missing Number',
    'Syllogism',
    'Venn Diagram',
    'Blood Relation',
    'Direction & Distance',
    'Ranking & Order',
    'Sitting Arrangement',
    'Puzzle',
    'Dice & Cube',
    'Calendar',
    'Clock',
    'Counting Figures',
    'Mirror & Water Image',
    'Paper Cutting & Folding',
    'Statement & Assumption/Conclusion',
  ],
  english: [
    'Noun',
    'Pronoun',
    'Adjective',
    'Verb (Basic & Advance)',
    'Adverb',
    'Preposition',
    'Conjunction',
    'Article',
    'Tense',
    'Subject-Verb Agreement (Syntax)',
    'Conditional Sentences',
    'Question Tag',
    'Active & Passive Voice',
    'Direct & Indirect Speech (Narration)',
    'Vocabulary (Synonyms, Antonyms, One-Word Substitution, Idioms & Phrases)',
    'Cloze Test',
    'Reading Comprehension',
    'Para Jumbles (PQRS)',
  ],
};

export function createStarterSyllabusTopics(ownerId: string): SyllabusTopic[] {
  const result: SyllabusTopic[] = [];
  (Object.keys(STARTER_SYLLABUS_CHAPTERS) as SyllabusSubjectId[]).forEach((subject) => {
    const meta = SYLLABUS_SUBJECT_META[subject];
    STARTER_SYLLABUS_CHAPTERS[subject].forEach((title, idx) => {
      const padded = String(idx + 1).padStart(2, '0');
      result.push({
        id: `syl_${subject}_${padded}`,
        ownerId,
        subject,
        teacherName: meta.teacherName,
        title,
        orderIndex: idx + 1,
        isCustom: false,
        classCompleted: false,
        classNotes: '',
        revisionCount: 0,
        lastRevisedDate: '',
        completedDate: '',
      });
    });
  });
  return result;
}

export function isValidSyllabusSubjectId(val: unknown): val is SyllabusSubjectId {
  return val === 'maths' || val === 'reasoning' || val === 'english';
}

export function normalizeSyllabusTopic(
  id: string,
  raw: unknown,
  fallbackOwnerId: string,
): SyllabusTopic | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Record<string, unknown>;
  const subject: SyllabusSubjectId = isValidSyllabusSubjectId(d.subject) ? d.subject : 'maths';
  const title = typeof d.title === 'string' ? sanitizePlainText(d.title, 140) : '';
  if (!title) return null;

  const meta = SYLLABUS_SUBJECT_META[subject];
  const teacherName =
    typeof d.teacherName === 'string' && d.teacherName.trim()
      ? sanitizePlainText(d.teacherName, 100)
      : meta.teacherName;

  const lastRevisedDate =
    typeof d.lastRevisedDate === 'string' && VALID_DATE_ISO_REGEX.test(d.lastRevisedDate)
      ? d.lastRevisedDate
      : '';
  const completedDate =
    typeof d.completedDate === 'string' && VALID_DATE_ISO_REGEX.test(d.completedDate)
      ? d.completedDate
      : '';

  return {
    id: toValidFirestoreId(d.id ?? id, 'syl'),
    ownerId: typeof d.ownerId === 'string' && d.ownerId.trim() ? d.ownerId : fallbackOwnerId,
    subject,
    teacherName,
    title,
    orderIndex:
      typeof d.orderIndex === 'number' && Number.isFinite(d.orderIndex)
        ? Math.max(0, Math.min(500, Math.round(d.orderIndex)))
        : 99,
    isCustom: Boolean(d.isCustom),
    classCompleted: Boolean(d.classCompleted),
    classNotes: typeof d.classNotes === 'string' ? sanitizePlainText(d.classNotes, 200) : '',
    revisionCount:
      typeof d.revisionCount === 'number' && Number.isFinite(d.revisionCount)
        ? Math.max(0, Math.min(999, Math.round(d.revisionCount)))
        : 0,
    lastRevisedDate,
    completedDate,
  };
}

export function mergeSyllabusWithStarters(
  savedTopics: SyllabusTopic[],
  ownerId: string,
): SyllabusTopic[] {
  const starters = createStarterSyllabusTopics(ownerId);
  const byId = new Map<string, SyllabusTopic>();
  for (const s of starters) {
    byId.set(s.id, s);
  }
  for (const t of savedTopics) {
    byId.set(t.id, { ...t, ownerId });
  }
  return Array.from(byId.values()).sort((a, b) => {
    if (a.subject !== b.subject) {
      const order: Record<SyllabusSubjectId, number> = { maths: 0, reasoning: 1, english: 2 };
      return order[a.subject] - order[b.subject];
    }
    if (a.isCustom !== b.isCustom) return a.isCustom ? 1 : -1;
    if (a.orderIndex !== b.orderIndex) return a.orderIndex - b.orderIndex;
    return a.title.localeCompare(b.title);
  });
}

function diffDaysBetweenIso(fromIso: string, toIso: string): number {
  const [fy, fm, fd] = fromIso.split('-').map(Number);
  const [ty, tm, td] = toIso.split('-').map(Number);
  if (!fy || !fm || !fd || !ty || !tm || !td) return 0;
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((toUtc - fromUtc) / 86_400_000);
}

export interface SpacedRevisionRecommendation {
  topic: SyllabusTopic;
  targetIntervalDays: number;
  daysSinceLast: number;
  daysUntilDue: number;
  isDue: boolean;
  cycleLabel: string;
  urgencyScore: number;
}

export function getSpacedRevisionStatus(
  topic: SyllabusTopic,
  todayIso: string,
): SpacedRevisionRecommendation | null {
  if (!topic.classCompleted && topic.revisionCount === 0) {
    return null;
  }

  const targetIntervalDays =
    topic.revisionCount === 0
      ? 1
      : topic.revisionCount === 1
        ? 3
        : topic.revisionCount === 2
          ? 7
          : 21;

  const anchorDate =
    topic.revisionCount === 0
      ? topic.completedDate || todayIso
      : topic.lastRevisedDate || topic.completedDate || todayIso;

  const daysSinceLast = Math.max(0, diffDaysBetweenIso(anchorDate, todayIso));
  const daysUntilDue = targetIntervalDays - daysSinceLast;
  const isDue =
    topic.revisionCount === 0
      ? topic.classCompleted
      : daysSinceLast >= targetIntervalDays;

  const cycleLabel =
    topic.revisionCount === 0
      ? '1st Revision (Day 1 Rule)'
      : topic.revisionCount === 1
        ? '3-Day Revision'
        : topic.revisionCount === 2
          ? '7-Day Revision'
          : '21-Day Mastery Revision';

  const urgencyScore = isDue
    ? 1000 + Math.max(0, daysSinceLast - targetIntervalDays) * 10 + (topic.revisionCount === 0 ? 50 : 0)
    : Math.max(0, 500 - daysUntilDue);

  return {
    topic,
    targetIntervalDays,
    daysSinceLast,
    daysUntilDue,
    isDue,
    cycleLabel,
    urgencyScore,
  };
}



