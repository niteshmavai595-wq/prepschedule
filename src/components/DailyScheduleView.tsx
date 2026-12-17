import React, { useEffect, useMemo, useState } from 'react';
import {
  Battery,
  BatteryCharging,
  Bell,
  BellRing,
  BookOpenCheck,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coffee,
  Copy,
  FileCheck2,
  Flame,
  GraduationCap,
  Lock,
  Maximize2,
  Pause,
  Pencil,
  Pin,
  Play,
  Plus,
  RotateCcw,
  Save,
  ShieldAlert,
  Sparkles,
  Square,
  Trash2,
  Unlock,
  Volume2,
  VolumeX,
  Waves,
  X,
} from 'lucide-react';
import {
  ALARM_TUNES,
  AMBIENT_FOCUS_SOUNDS,
  AlarmTuneId,
  AmbientFocusSoundId,
  CustomCalendarEvent,
  DailyLog,
  DailyScheduleBlock,
  DayTemplate,
  MockTestLog,
  SpacedRevisionRecommendation,
  SyllabusTopic,
  getColorTheme,
  sanitizePlainText,
} from '../types/timetable';
import {
  previewAlarmTune,
  previewAmbientFocusSound,
  stopAlarmLoop,
  stopAmbientFocusLoop,
} from '../utils/alarmAudio';
import {
  LIFETIME_YEARS,
  MAX_DATE_ISO,
  MIN_DATE_ISO,
  MONTH_LABELS,
  addDaysIso,
  evaluateSlotTimeWindow,
  formatCountdownHMS,
  formatDateHuman,
  formatShortDateLabel,
  formatTime12h,
  getHolidaysForDate,
  getTodayClampedIso,
  isFutureDateIso,
  isSundayIso,
  toIsoDate,
} from '../utils/calendar2026_2027';
import { TargetExamCountdownCard } from './TargetExamCountdownCard';
import { WeeklyStudyChart } from './WeeklyStudyChart';

const HINDI_MOTIVATIONAL_LINES: string[] = [
  'मेहनत इतनी खामोशी से करो कि सफलता शोर मचा दे।',
  'हर दिन का छोटा-सा अनुशासन ही एक दिन बड़ी कामयाबी बनता है।',
  'आज की पढ़ाई और आज की मेहनत ही कल का सुनहरा भविष्य लिखती है।',
  'सपने वो नहीं जो नींद में आएँ, सपने वो हैं जो आपको सोने न दें।',
  'जब इरादा मज़बूत हो, तो हर मुश्किल रास्ता भी आसान लगने लगता है।',
  'भीड़ का हिस्सा नहीं, अपनी मेहनत से अपनी अलग पहचान बनाओ।',
  'सफलता एक दिन में नहीं मिलती, लेकिन रोज़ की मेहनत से एक दिन ज़रूर मिलती है।',
  'रुकना मना है—आज एक घंटा ज़्यादा पढ़ो, कल खुद पर गर्व होगा।',
  'असफलता से मत डरो, हर गलती तुम्हें मंज़िल के और करीब ले जाती है।',
  'कल किसने देखा है—जो करना है, आज और अभी इसी रूटीन से शुरू करो।',
  'जितना कठिन संघर्ष होगा, जीत उतनी ही शानदार होगी।',
  'वक्त सबका आता है, बस अपना वक्त लाने के लिए रोज़ ईमानदारी से मेहनत करनी पड़ती है।',
  'लक्ष्य पर नज़र रखो और हर दिन अपने कल से बेहतर बनो।',
  'नियमित अभ्यास और धैर्य ही किसी भी परीक्षा को जीतने की सबसे बड़ी कुंजी है।',
  'थक कर बैठना नहीं है—जब तक लक्ष्य न मिल जाए, चलते रहना है।',
];

function getDateSeedIndex(dateIso: string): number {
  let sum = 0;
  for (let i = 0; i < dateIso.length; i++) {
    sum += dateIso.charCodeAt(i) * (i + 1);
  }
  return sum % HINDI_MOTIVATIONAL_LINES.length;
}

interface DailyScheduleViewProps {
  selectedDate: string;
  onSelectDate: (iso: string) => void;
  blocks: DailyScheduleBlock[];
  isCustomDateSchedule: boolean;
  dailyLog: DailyLog | undefined;
  dayTemplates: Record<string, DayTemplate>;
  dailyLogs: Record<string, DailyLog>;
  studyStreak: number;
  customEvents: CustomCalendarEvent[];
  quickPins: string[];
  onSaveQuickPins: (pins: string[]) => Promise<void>;
  mockTest: MockTestLog | undefined;
  onSaveMockTest: (payload: Omit<MockTestLog, 'id' | 'ownerId'>) => Promise<void>;
  onOpenMockHistoryTab: () => void;
  activeBlockId: string | null;
  activeTimerDateIso: string;
  activeTimerBlock: DailyScheduleBlock | null;
  timerSecondsLeft: number;
  timerTotalSeconds: number;
  timerRunning: boolean;
  breakActive: boolean;
  breakSecondsLeft: number;
  onStartBreak: () => void;
  onEndBreakAndResume: () => void;
  onStartBlockTimer: (block: DailyScheduleBlock, slotDateIso?: string) => void;
  onNotifySlotBlocked: (block: DailyScheduleBlock, dateIso: string) => void;
  onToggleTimer: () => void;
  onResetTimer: () => void;
  onToggleBlockComplete: (block: DailyScheduleBlock) => void;
  onCompleteActiveBlockNow: () => void;
  onAddBlock: () => void;
  onEditBlock: (block: DailyScheduleBlock) => void;
  onDeleteBlock: (blockId: string) => void;
  onResetDateToDefault: () => void;
  onOpenCopyModal: () => void;
  onSaveDailyNotes: (notes: string) => Promise<void>;
  onStartNextDay: () => Promise<void>;
  onOpenCalendarTab: () => void;
  strictFocusEnabled: boolean;
  onToggleStrictFocus: (enabled: boolean) => void;
  keepScreenAwake: boolean;
  onToggleKeepScreenAwake: (enabled: boolean) => void;
  classModeActive: boolean;
  onAttendLiveClass: () => void;
  onLogCatchUpTime: (
    block: DailyScheduleBlock,
    minutes: number,
    markCompleted: boolean,
    note?: string,
  ) => Promise<void>;
  alarmTune: AlarmTuneId;
  onChangeAlarmTune: (tune: AlarmTuneId) => void;
  ambientSound: AmbientFocusSoundId;
  onChangeAmbientSound: (sound: AmbientFocusSoundId) => void;
  ambientEnabled: boolean;
  onToggleAmbientEnabled: (enabled: boolean) => void;
  alarmVolume: number;
  onChangeAlarmVolume: (volume: number) => void;
  onCommitAlarmVolume: (volume: number) => void;
  onToggleSoundMute: () => void;
  notifTimerEnabled: boolean;
  onToggleNotifTimer: () => void;
  onEnterFocusMode: () => void;
  targetExamName: string;
  targetExamDate: string;
  onSaveTargetExam: (name: string, date: string) => void | Promise<void>;
  suggestedRevisions: SpacedRevisionRecommendation[];
  onOpenSyllabusTab: () => void;
  onIncrementTopicRevision: (topic: SyllabusTopic) => Promise<void>;
}

export const DailyScheduleView: React.FC<DailyScheduleViewProps> = ({
  selectedDate,
  onSelectDate,
  blocks,
  isCustomDateSchedule,
  dailyLog,
  dayTemplates,
  dailyLogs,
  studyStreak,
  customEvents,
  quickPins,
  onSaveQuickPins,
  mockTest,
  onSaveMockTest,
  onOpenMockHistoryTab,
  activeBlockId,
  activeTimerDateIso,
  activeTimerBlock,
  timerSecondsLeft,
  timerTotalSeconds,
  timerRunning,
  breakActive,
  breakSecondsLeft,
  onStartBreak,
  onEndBreakAndResume,
  onStartBlockTimer,
  onNotifySlotBlocked,
  onToggleTimer,
  onResetTimer,
  onToggleBlockComplete,
  onCompleteActiveBlockNow,
  onAddBlock,
  onEditBlock,
  onDeleteBlock,
  onResetDateToDefault,
  onOpenCopyModal,
  onSaveDailyNotes,
  onStartNextDay,
  onOpenCalendarTab,
  strictFocusEnabled,
  onToggleStrictFocus,
  keepScreenAwake,
  onToggleKeepScreenAwake,
  classModeActive,
  onAttendLiveClass,
  onLogCatchUpTime,
  alarmTune,
  onChangeAlarmTune,
  ambientSound,
  onChangeAmbientSound,
  ambientEnabled,
  onToggleAmbientEnabled,
  alarmVolume,
  onChangeAlarmVolume,
  onCommitAlarmVolume,
  onToggleSoundMute,
  notifTimerEnabled,
  onToggleNotifTimer,
  onEnterFocusMode,
  targetExamName,
  targetExamDate,
  onSaveTargetExam,
  suggestedRevisions,
  onOpenSyllabusTab,
  onIncrementTopicRevision,
}) => {
  const [notesDraft, setNotesDraft] = useState(dailyLog?.notes ?? '');
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesSavedNotice, setNotesSavedNotice] = useState(false);
  const [advancingDay, setAdvancingDay] = useState(false);

  // Quick Revision Pin-Board input
  const [pinDraft, setPinDraft] = useState('');
  const [quoteOffset, setQuoteOffset] = useState(0);

  const activeHindiLine =
    HINDI_MOTIVATIONAL_LINES[
      (getDateSeedIndex(selectedDate) + quoteOffset) %
        HINDI_MOTIVATIONAL_LINES.length
    ];

  // Mock Test Card state for selected date
  const [mockEnabled, setMockEnabled] = useState(Boolean(mockTest?.enabled));
  const [examName, setExamName] = useState(mockTest?.examName ?? '');
  const [marksScoredStr, setMarksScoredStr] = useState(
    mockTest ? String(mockTest.marksScored) : '0',
  );
  const [totalMarksStr, setTotalMarksStr] = useState(
    mockTest ? String(mockTest.totalMarks) : '200',
  );
  const [timeTakenStr, setTimeTakenStr] = useState(
    mockTest ? String(mockTest.timeTakenMinutes) : '60',
  );
  const [weakTopics, setWeakTopics] = useState(mockTest?.weakTopics ?? '');
  const [savingMock, setSavingMock] = useState(false);
  const [mockSavedNotice, setMockSavedNotice] = useState(false);

  // Flexible Catch-Up logger state
  const [catchUpBlockId, setCatchUpBlockId] = useState<string | null>(null);
  const [catchUpMinutesStr, setCatchUpMinutesStr] = useState('30');
  const [catchUpMarkDone, setCatchUpMarkDone] = useState(true);
  const [catchUpNote, setCatchUpNote] = useState('');
  const [savingCatchUp, setSavingCatchUp] = useState(false);

  // Audio Preview state inside Timer card
  const [testingAlarm, setTestingAlarm] = useState(false);
  const [testingAmbient, setTestingAmbient] = useState(false);
  const [revisingTopicId, setRevisingTopicId] = useState<string | null>(null);

  useEffect(() => {
    setNotesDraft(dailyLog?.notes ?? '');
    setNotesSavedNotice(false);
    setQuoteOffset(0);
    setCatchUpBlockId(null);
  }, [selectedDate, dailyLog?.notes]);

  useEffect(() => {
    setMockEnabled(Boolean(mockTest?.enabled));
    setExamName(mockTest?.examName ?? '');
    setMarksScoredStr(mockTest ? String(mockTest.marksScored) : '0');
    setTotalMarksStr(mockTest ? String(mockTest.totalMarks) : '200');
    setTimeTakenStr(mockTest ? String(mockTest.timeTakenMinutes) : '60');
    setWeakTopics(mockTest?.weakTopics ?? '');
    setMockSavedNotice(false);
  }, [selectedDate, mockTest]);

  const completedSet = new Set(dailyLog?.completedBlockIds ?? []);
  const completedCount = blocks.filter((b) => completedSet.has(b.id)).length;
  const totalScheduledMinutes = blocks.reduce((sum, b) => sum + b.timerMinutes, 0);
  const blockCompletedMinutes = blocks
    .filter((b) => completedSet.has(b.id))
    .reduce((sum, b) => sum + b.timerMinutes, 0);
  const catchUpMinutes = dailyLog?.catchUpMinutes ?? 0;
  const completedMinutes = Math.min(1440, blockCompletedMinutes + catchUpMinutes);
  const scorePercent =
    blocks.length > 0 ? Math.round((completedCount / blocks.length) * 100) : 0;

  // Live System Clock Awareness (updates every 15s)
  const [now, setNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(new Date());
    }, 15_000);
    return () => window.clearInterval(id);
  }, []);

  const realTodayIso = toIsoDate(now);
  const isViewingToday = selectedDate === realTodayIso;
  const isViewingFutureDate = isFutureDateIso(selectedDate, realTodayIso);
  const shortSelectedDate = formatShortDateLabel(selectedDate);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const latestEndMinutes =
    blocks.length > 0 ? Math.max(...blocks.map((b) => b.endMinutes)) : 0;
  const allSlotsEndedToday =
    isViewingToday && blocks.length > 0 && nowMinutes >= latestEndMinutes;

  const isSunday = isSundayIso(selectedDate);
  const selectedYearNum = Number(selectedDate.slice(0, 4)) || new Date().getFullYear();
  const selectedMonthNum = Number(selectedDate.slice(5, 7)) || 1;
  const selectedDateHolidays = useMemo(
    () => getHolidaysForDate(selectedDate, customEvents),
    [selectedDate, customEvents],
  );
  const activeBlock = activeTimerBlock;
  const activeTimerWindow = activeBlock
    ? evaluateSlotTimeWindow(
        activeTimerDateIso,
        activeBlock.startMinutes,
        activeBlock.endMinutes,
        now,
      )
    : null;
  const isActiveTimerStartBlocked =
    !activeBlock || (!timerRunning && activeTimerWindow?.status !== 'active');

  const safeTotal = Math.max(1, timerTotalSeconds);
  const progressRatio = breakActive
    ? Math.max(0, Math.min(1, 1 - breakSecondsLeft / 300))
    : Math.max(0, Math.min(1, 1 - timerSecondsLeft / safeTotal));
  const ringRadius = 64;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressRatio);

  const parsedScored = Math.max(0, Math.min(10000, Number(marksScoredStr) || 0));
  const parsedTotal = Math.max(1, Math.min(10000, Number(totalMarksStr) || 100));
  const computedMockPct = Math.max(
    0,
    Math.min(100, Math.round((parsedScored / parsedTotal) * 1000) / 10),
  );

  const handleYearOrMonthSwitch = (yearNum: number, monthNum: number) => {
    const candidate = `${yearNum}-${String(monthNum).padStart(2, '0')}-01`;
    if (candidate < MIN_DATE_ISO) {
      onSelectDate(MIN_DATE_ISO);
    } else if (candidate > MAX_DATE_ISO) {
      onSelectDate(MAX_DATE_ISO);
    } else {
      onSelectDate(candidate);
    }
  };

  const handleSaveNotesClick = async () => {
    setSavingNotes(true);
    try {
      await onSaveDailyNotes(notesDraft);
      setNotesSavedNotice(true);
      window.setTimeout(() => setNotesSavedNotice(false), 2000);
    } finally {
      setSavingNotes(false);
    }
  };

  const handleNextDayAction = async () => {
    setAdvancingDay(true);
    try {
      if (notesDraft !== (dailyLog?.notes ?? '')) {
        await onSaveDailyNotes(notesDraft);
      }
      await onStartNextDay();
    } finally {
      setAdvancingDay(false);
    }
  };

  const persistMockPayload = async (nextEnabled: boolean) => {
    setSavingMock(true);
    try {
      const scored = Math.max(0, Math.min(10000, Number(marksScoredStr) || 0));
      const total = Math.max(1, Math.min(10000, Number(totalMarksStr) || 100));
      const pct = Math.max(0, Math.min(100, Math.round((scored / total) * 1000) / 10));
      const timeMins = Math.max(0, Math.min(600, Math.round(Number(timeTakenStr) || 0)));

      await onSaveMockTest({
        date: selectedDate,
        enabled: nextEnabled,
        examName: sanitizePlainText(examName, 100),
        marksScored: scored,
        totalMarks: total,
        percentage: pct,
        timeTakenMinutes: timeMins,
        weakTopics: sanitizePlainText(weakTopics, 600),
      });
      setMockSavedNotice(true);
      window.setTimeout(() => setMockSavedNotice(false), 2000);
    } finally {
      setSavingMock(false);
    }
  };

  const handleToggleMockSwitch = async () => {
    const next = !mockEnabled;
    setMockEnabled(next);
    await persistMockPayload(next);
  };

  const handleAddPin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizePlainText(pinDraft, 120);
    if (!cleaned || quickPins.length >= 5) return;
    setPinDraft('');
    await onSaveQuickPins([...quickPins, cleaned]);
  };

  const handleRemovePin = async (idx: number) => {
    await onSaveQuickPins(quickPins.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-5">
      {/* Target Exam Countdown Card */}
      <TargetExamCountdownCard
        examName={targetExamName}
        examDate={targetExamDate}
        onSave={onSaveTargetExam}
        compact
      />

      {/* 0. Daily Hindi Motivational Line */}
      <div className="theme-surface border rounded-xl px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <span className="w-8 h-8 rounded-lg bg-accent-soft text-accent flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
              आज का प्रेरक विचार &middot; PrepSchedule
            </p>
            <p className="text-sm sm:text-base font-semibold theme-text leading-snug mt-0.5">
              &ldquo;{activeHindiLine}&rdquo;
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setQuoteOffset((o) => o + 1)}
          className="self-start sm:self-center px-3 py-1.5 text-xs font-medium theme-inset border rounded-lg theme-text hover:border-accent transition-colors whitespace-nowrap shrink-0"
        >
          नया विचार
        </button>
      </div>

      {/* 1. Compact Quick Revision Pin-Board (up to 5 vocab words / formulas) */}
      <div className="theme-surface border rounded-xl p-3.5 sm:p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Pin className="w-4 h-4 text-accent shrink-0" />
            <h2 className="text-xs sm:text-sm font-semibold theme-text">
              Quick Revision Pin-Board
            </h2>
            <span className="text-[11px] font-mono theme-muted tabular-nums">
              {quickPins.length}/5
            </span>
          </div>

          <form onSubmit={(e) => void handleAddPin(e)} className="flex items-center gap-1.5 flex-1 sm:flex-initial max-w-md">
            <input
              type="text"
              maxLength={120}
              disabled={quickPins.length >= 5}
              value={pinDraft}
              onChange={(e) => setPinDraft(e.target.value)}
              placeholder={
                quickPins.length >= 5
                  ? '5/5 pins full — remove one to add'
                  : 'Pin a vocab word or formula (e.g. a² - b² = (a-b)(a+b))'
              }
              className="flex-1 min-w-[160px] px-2.5 py-1.5 text-xs theme-inset border rounded-lg theme-text placeholder:opacity-60 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            />
            <button
              type="submit"
              disabled={quickPins.length >= 5 || !pinDraft.trim()}
              className="px-3 py-1.5 text-xs font-semibold btn-accent rounded-lg disabled:opacity-45 whitespace-nowrap shrink-0"
            >
              Pin
            </button>
          </form>
        </div>

        {quickPins.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {quickPins.map((pin, idx) => (
              <div
                key={`${idx}_${pin}`}
                className="inline-flex items-center gap-2 px-2.5 py-1.5 text-xs theme-inset border rounded-lg max-w-full"
              >
                <span className="font-medium theme-text break-words">{pin}</span>
                <button
                  type="button"
                  aria-label={`Unpin ${pin}`}
                  onClick={() => void handleRemovePin(idx)}
                  className="theme-muted hover:text-rose-500 shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs theme-muted">
            Pin up to 5 tricky English vocab words, idioms, or math formulas here for instant recall every time you open PrepSchedule.
          </p>
        )}
      </div>

      {/* 1B. Suggested Revision Today (3-7-21 Day Spaced Revision) */}
      {suggestedRevisions.length > 0 && (
        <div className="theme-surface border border-accent/45 rounded-xl p-3.5 sm:p-4 space-y-2.5 bg-accent-soft">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <BookOpenCheck className="w-4 h-4 text-accent shrink-0" />
              <h2 className="text-xs sm:text-sm font-bold theme-text truncate">
                🧠 Suggested Revision Today (3-7-21 Rule) &middot; {suggestedRevisions.length} due
              </h2>
            </div>
            <button
              type="button"
              onClick={onOpenSyllabusTab}
              className="text-xs font-semibold text-accent hover:underline whitespace-nowrap"
            >
              Open Batch Syllabus &rarr;
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {suggestedRevisions.slice(0, 3).map((rec) => (
              <div
                key={rec.topic.id}
                className="theme-surface border rounded-lg px-3 py-2 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold theme-text truncate">
                    {rec.topic.title}
                  </p>
                  <p className="text-[11px] theme-muted truncate">
                    {rec.topic.teacherName} &middot;{' '}
                    <span className="text-accent font-medium">{rec.cycleLabel}</span>
                  </p>
                </div>
                <button
                  type="button"
                  disabled={revisingTopicId === rec.topic.id}
                  onClick={async () => {
                    setRevisingTopicId(rec.topic.id);
                    try {
                      await onIncrementTopicRevision(rec.topic);
                    } finally {
                      setRevisingTopicId(null);
                    }
                  }}
                  className="tactile-btn px-2.5 py-1.5 text-[11px] font-bold btn-accent rounded-md whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  +1 Revised ({rec.topic.revisionCount}x)
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* End-of-Day Banner (after all scheduled slots have passed today) */}
      {allSlotsEndedToday && selectedDate < MAX_DATE_ISO && (
        <div className="theme-surface border border-accent rounded-xl p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-accent-soft">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-lg bg-accent-solid flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold theme-text leading-snug">
                Today&apos;s schedule window has ended! Ready to plan or preview Tomorrow?
              </p>
              <p className="text-xs theme-muted mt-0.5">
                Current time: <span className="font-mono tabular-nums">{formatTime12h(nowMinutes)}</span> &middot; You can still mark late completions or make up missed blocks below.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={advancingDay}
            onClick={() => void handleNextDayAction()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold btn-accent rounded-lg disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <span>{advancingDay ? 'Switching...' : 'Switch to Tomorrow'}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 2. Lifetime Date Switcher, Streak, Mock Test Toggle & Daily Score */}
      <div className="theme-surface border rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold theme-text tracking-tight">
                {formatDateHuman(selectedDate)}
              </h1>
              {isSunday && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Sunday Revision</span>
                </span>
              )}
              {selectedDateHolidays.map((ev) => (
                <span
                  key={ev.id}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md border ${
                    ev.kind === 'exam'
                      ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30'
                      : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
                  }`}
                >
                  <span>{ev.kind === 'exam' ? '📝' : '🪔'}</span>
                  <span>{ev.title}</span>
                </span>
              ))}
              {mockEnabled && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md bg-accent-soft text-accent border border-accent">
                  <FileCheck2 className="w-3.5 h-3.5" />
                  <span>Mock Test</span>
                </span>
              )}
              <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md theme-inset border theme-text">
                <Flame className="w-3.5 h-3.5 text-amber-500" />
                <span className="font-mono tabular-nums">{studyStreak}d streak</span>
              </span>
            </div>
            <p className="text-xs theme-muted">
              {isCustomDateSchedule
                ? 'Custom schedule for this date'
                : 'Using Default Daily Schedule'}
              {' · '}
              <span className="font-mono tabular-nums">
                {blocks.length} blocks · {(totalScheduledMinutes / 60).toFixed(1)} hrs total
              </span>
              {isViewingToday && (
                <>
                  {' · '}
                  <span className="font-mono tabular-nums font-medium theme-text">
                    Now: {formatTime12h(nowMinutes)}
                  </span>
                </>
              )}
            </p>
          </div>

          {/* Quick Day Controls + Date Picker + Month/Year Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-lg border theme-inset overflow-hidden">
              <button
                type="button"
                disabled={selectedDate <= MIN_DATE_ISO}
                onClick={() => onSelectDate(addDaysIso(selectedDate, -1))}
                className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium theme-text hover:opacity-80 disabled:opacity-40 transition-colors whitespace-nowrap"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Previous Day</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectDate(getTodayClampedIso())}
                className="px-3 py-2 text-xs font-semibold text-accent border-x theme-border hover:opacity-80 transition-colors whitespace-nowrap"
              >
                Today
              </button>
              <button
                type="button"
                disabled={selectedDate >= MAX_DATE_ISO}
                onClick={() => onSelectDate(addDaysIso(selectedDate, 1))}
                className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium theme-text hover:opacity-80 disabled:opacity-40 transition-colors whitespace-nowrap"
              >
                <span>Next Day</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <input
              type="date"
              aria-label="Pick study date"
              min={MIN_DATE_ISO}
              max={MAX_DATE_ISO}
              value={selectedDate}
              onChange={(e) => e.target.value && onSelectDate(e.target.value)}
              className="px-3 py-1.5 text-xs font-mono tabular-nums theme-inset border rounded-lg theme-text"
            />

            <select
              aria-label="Jump to month"
              value={selectedMonthNum}
              onChange={(e) => handleYearOrMonthSwitch(selectedYearNum, Number(e.target.value))}
              className="px-2.5 py-1.5 text-xs font-medium theme-inset border rounded-lg theme-text"
            >
              {MONTH_LABELS.map((m) => (
                <option key={m.month} value={m.month} className="text-slate-900 bg-white">
                  {m.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Jump to year"
              value={selectedYearNum}
              onChange={(e) => handleYearOrMonthSwitch(Number(e.target.value), selectedMonthNum)}
              className="px-2.5 py-1.5 text-xs font-mono font-medium theme-inset border rounded-lg theme-text"
            >
              {LIFETIME_YEARS.map((y) => (
                <option key={y} value={y} className="text-slate-900 bg-white">
                  {y}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onOpenCalendarTab}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium theme-inset border rounded-lg theme-text hover:opacity-90 transition-colors whitespace-nowrap"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Month View</span>
            </button>
          </div>
        </div>

        {/* Any-Day Mock Test Toggle Row */}
        <div className="pt-3 border-t theme-border flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={mockEnabled}
              onClick={() => void handleToggleMockSwitch()}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                mockEnabled ? 'bg-accent-solid' : 'bg-black/20 dark:bg-white/20'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                  mockEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
            <div>
              <span className="text-xs font-semibold theme-text block">
                Mock Test Taken Today
              </span>
              <span className="text-[11px] theme-muted block">
                Toggle on any date to log exam marks, percentage, and weak topics
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenMockHistoryTab}
            className="text-xs font-semibold text-accent hover:underline whitespace-nowrap"
          >
            View Mock Test History &rarr;
          </button>
        </div>

        {/* Mock Test Card (expanded when toggled ON for this date) */}
        {mockEnabled && (
          <div className="theme-inset border border-accent rounded-xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-accent" />
                <h2 className="text-sm font-semibold theme-text">
                  Mock Test Score Log ({selectedDate})
                </h2>
              </div>
              <span className="font-mono text-sm font-bold text-accent tabular-nums">
                {computedMockPct.toFixed(1)}% Score
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="space-y-1 sm:col-span-2 lg:col-span-1">
                <label className="block text-[11px] font-semibold theme-muted">
                  Exam / Test Name
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={examName}
                  onChange={(e) => setExamName(e.target.value)}
                  placeholder="e.g. SSC CGL, RRB, Rajasthan CET"
                  className="w-full px-3 py-2 text-xs theme-surface border rounded-lg theme-text"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold theme-muted">
                  Marks Scored
                </label>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  max={10000}
                  value={marksScoredStr}
                  onChange={(e) => setMarksScoredStr(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono tabular-nums theme-surface border rounded-lg theme-text"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold theme-muted">
                  Total Marks
                </label>
                <input
                  type="number"
                  step="1"
                  min={1}
                  max={10000}
                  value={totalMarksStr}
                  onChange={(e) => setTotalMarksStr(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono tabular-nums theme-surface border rounded-lg theme-text"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold theme-muted">
                  Time Taken (mins)
                </label>
                <input
                  type="number"
                  min={0}
                  max={600}
                  value={timeTakenStr}
                  onChange={(e) => setTimeTakenStr(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono tabular-nums theme-surface border rounded-lg theme-text"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
              <div className="flex-1 space-y-1">
                <label className="block text-[11px] font-semibold theme-muted">
                  Weak Topics / Mistake Notes
                </label>
                <input
                  type="text"
                  maxLength={600}
                  value={weakTopics}
                  onChange={(e) => setWeakTopics(e.target.value)}
                  placeholder="e.g. Mensuration prism volume, syllogism accuracy, cloze test..."
                  className="w-full px-3 py-2 text-xs theme-surface border rounded-lg theme-text"
                />
              </div>
              <button
                type="button"
                disabled={savingMock}
                onClick={() => void persistMockPayload(true)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold btn-accent rounded-lg disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {savingMock
                    ? 'Saving...'
                    : mockSavedNotice
                      ? 'Mock Saved'
                      : 'Save Mock Test'}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Daily Score & Progress Strip */}
        <div className="pt-4 border-t theme-border flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex-1 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold theme-text">
                Daily Score &amp; Progress
              </span>
              <span className="font-mono tabular-nums theme-text">
                <strong>{scorePercent}%</strong> &middot; {completedCount}/{blocks.length} subjects &middot;{' '}
                {completedMinutes}/{totalScheduledMinutes} mins
                {catchUpMinutes > 0 && (
                  <>
                    {' · '}
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                      +{catchUpMinutes}m catch-up
                    </span>
                  </>
                )}
                {' · '}
                <span className="text-accent">
                  {dailyLog?.classMinutes ?? 0}m class
                </span>
                {(dailyLog?.distractionAlerts ?? 0) > 0 && (
                  <>
                    {' · '}
                    <span className="text-amber-400">
                      {dailyLog?.distractionAlerts} distraction alert
                      {(dailyLog?.distractionAlerts ?? 0) === 1 ? '' : 's'}
                    </span>
                  </>
                )}
              </span>
            </div>
            <div className="score-3d-track h-2.5 bg-black/10 dark:bg-white/10 rounded-full overflow-hidden">
              <div
                className="score-3d-fill h-full bg-accent-solid rounded-full transition-all duration-300"
                style={{ width: `${scorePercent}%` }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenCopyModal}
              className="tactile-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium theme-inset border rounded-lg theme-text hover:opacity-90 transition-colors whitespace-nowrap"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy Schedule</span>
            </button>

            {isCustomDateSchedule && (
              <button
                type="button"
                onClick={onResetDateToDefault}
                className="tactile-btn px-3 py-2 text-xs font-medium theme-muted theme-inset border rounded-lg hover:opacity-100 transition-colors whitespace-nowrap"
              >
                Use Default
              </button>
            )}

            <button
              type="button"
              disabled={advancingDay || selectedDate >= MAX_DATE_ISO}
              onClick={() => void handleNextDayAction()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold btn-accent rounded-lg disabled:opacity-45 transition-colors whitespace-nowrap"
            >
              <span>{advancingDay ? 'Saving...' : 'Start Next Day'}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* 3. Main 2-Column Split: Subject Schedule Cards + Live Timer & Notes */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Subject Cards */}
        <div className="xl:col-span-7 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold theme-text">
                Daily Subjects
              </h2>
              <p className="text-xs theme-muted">
                {isViewingFutureDate
                  ? `Future schedule (${shortSelectedDate}) — Start timers stay locked until their scheduled date and time`
                  : 'Click any subject card or tick its checkbox to start its live countdown timer'}
              </p>
            </div>
            <button
              type="button"
              onClick={onAddBlock}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold btn-accent rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Subject</span>
            </button>
          </div>

          {blocks.length === 0 ? (
            <div className="theme-surface border rounded-xl p-10 text-center space-y-3">
              <p className="text-sm theme-muted">
                No subjects scheduled for {formatDateHuman(selectedDate)}.
              </p>
              <button
                type="button"
                onClick={onAddBlock}
                className="px-4 py-2 text-xs font-semibold btn-accent rounded-lg"
              >
                Add First Subject Block
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {blocks.map((block) => {
                const theme = getColorTheme(block.color);
                const isCompleted = completedSet.has(block.id);
                const isActive =
                  activeBlockId === block.id && activeTimerDateIso === selectedDate;
                const windowEval = evaluateSlotTimeWindow(
                  selectedDate,
                  block.startMinutes,
                  block.endMinutes,
                  now,
                );
                const isUpcomingSlot = windowEval.status === 'upcoming';
                const isMissedSlot = windowEval.status === 'missed';
                const isLiveWindow = windowEval.status === 'active';
                const isStartBlocked = !isLiveWindow;

                const startTimeLabel = formatTime12h(block.startMinutes);
                const upcomingTooltip = `Starts on ${shortSelectedDate} at ${startTimeLabel}`;
                const missedTooltip = "This session's time has already passed.";
                const cardLockTooltip = isUpcomingSlot
                  ? upcomingTooltip
                  : isMissedSlot
                    ? missedTooltip
                    : undefined;

                const isMissed = isMissedSlot && !isCompleted;
                const isHappening = isLiveWindow && !isCompleted;
                const isCatchUpOpen = catchUpBlockId === block.id;

                return (
                  <div
                    key={block.id}
                    onClick={() => {
                      if (isStartBlocked) {
                        onNotifySlotBlocked(block, selectedDate);
                        return;
                      }
                      onStartBlockTimer(block, selectedDate);
                    }}
                    role="button"
                    tabIndex={0}
                    aria-disabled={isStartBlocked}
                    title={cardLockTooltip}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (isStartBlocked) {
                          onNotifySlotBlocked(block, selectedDate);
                          return;
                        }
                        onStartBlockTimer(block, selectedDate);
                      }
                    }}
                    className={`tactile-card theme-surface border rounded-xl overflow-hidden transition-all duration-150 ${
                      isStartBlocked ? 'cursor-not-allowed' : 'cursor-pointer'
                    } ${
                      isActive
                        ? 'ring-2 ring-blue-500 shadow-sm'
                        : isHappening
                          ? 'ring-2 ring-emerald-500/80 shadow-[0_0_22px_-5px_rgba(16,185,129,0.5)]'
                          : isStartBlocked
                            ? 'opacity-90'
                            : 'hover:opacity-95'
                    } ${isCompleted ? 'opacity-80' : ''}`}
                  >
                    <div className={`h-1 w-full ${theme.bar}`} />
                    <div className="p-4 flex flex-col gap-3">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="flex items-start gap-3.5 min-w-0 flex-1">
                          {/* Tickbox / Start button: strictly enabled only within local start..end window */}
                          <span
                            className="inline-flex shrink-0"
                            title={
                              isStartBlocked
                                ? cardLockTooltip
                                : `Start timer for ${block.subjectName}`
                            }
                            onClick={(e) => {
                              if (isStartBlocked) {
                                e.stopPropagation();
                                onNotifySlotBlocked(block, selectedDate);
                              }
                            }}
                          >
                            <button
                              type="button"
                              disabled={isStartBlocked}
                              aria-disabled={isStartBlocked}
                              aria-label={
                                isStartBlocked
                                  ? cardLockTooltip
                                  : `Start timer for ${block.subjectName}`
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                if (isStartBlocked) {
                                  onNotifySlotBlocked(block, selectedDate);
                                  return;
                                }
                                onStartBlockTimer(block, selectedDate);
                              }}
                              className={`mt-0.5 w-7 h-7 rounded-md border shrink-0 flex items-center justify-center transition-colors ${
                                isCompleted
                                  ? 'bg-emerald-600 border-emerald-600 text-white'
                                  : isStartBlocked
                                    ? 'theme-inset theme-border theme-muted opacity-65 cursor-not-allowed'
                                    : isActive
                                      ? 'border-accent bg-accent-soft text-accent'
                                      : 'border-emerald-500/60 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/20'
                              }`}
                            >
                              {isCompleted ? (
                                <Check className="w-4 h-4" />
                              ) : isUpcomingSlot ? (
                                <Lock className="w-3.5 h-3.5" />
                              ) : isMissedSlot ? (
                                <Clock className="w-3.5 h-3.5" />
                              ) : (
                                <Play className="w-3 h-3" />
                              )}
                            </button>
                          </span>

                          <div className="min-w-0 space-y-1.5 flex-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs theme-muted">
                              <span className="font-mono tabular-nums font-medium theme-text">
                                {formatTime12h(block.startMinutes)} –{' '}
                                {formatTime12h(block.endMinutes)}
                              </span>
                              <span aria-hidden="true">&middot;</span>
                              <span className="font-mono tabular-nums">
                                {block.timerMinutes} mins
                              </span>

                              {isLiveWindow && !isCompleted && (
                                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-semibold rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40">
                                  <span>Happening Now</span>
                                </span>
                              )}

                              {isUpcomingSlot && (
                                <span
                                  title={upcomingTooltip}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-md theme-inset border border-amber-500/35 text-amber-700 dark:text-amber-300"
                                >
                                  <Lock className="w-3 h-3 shrink-0" />
                                  <span>Starts at {startTimeLabel}</span>
                                </span>
                              )}

                              {isMissedSlot && !isCompleted && (
                                <span
                                  title={missedTooltip}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-md bg-amber-500/12 text-amber-600 dark:text-amber-300 border border-amber-500/30"
                                >
                                  <Clock className="w-3 h-3 shrink-0" />
                                  <span>Missed / Time Passed</span>
                                </span>
                              )}

                              {isActive && (
                                <>
                                  <span aria-hidden="true">&middot;</span>
                                  <span className="font-semibold text-accent">
                                    {breakActive
                                      ? 'On 5-Min Break'
                                      : timerRunning
                                        ? 'Timer Running'
                                        : 'Timer Selected'}
                                  </span>
                                </>
                              )}
                            </div>

                            <h3
                              className={`text-base font-semibold ${
                                isCompleted ? 'line-through theme-muted' : 'theme-text'
                              }`}
                            >
                              {block.subjectName}
                            </h3>

                            {block.note && (
                              <p className="text-xs theme-muted leading-relaxed">
                                {block.note}
                              </p>
                            )}

                            <div className="pt-1 flex flex-wrap items-center gap-2">
                              {isLiveWindow && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onStartBlockTimer(block, selectedDate);
                                  }}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold theme-inset border border-accent text-accent rounded-md hover:bg-accent-soft transition-colors whitespace-nowrap"
                                >
                                  <Play className="w-3 h-3" />
                                  <span>{isActive && timerRunning ? 'Restart Timer' : 'Start Timer'}</span>
                                </button>
                              )}

                              {isUpcomingSlot && (
                                <span
                                  title={upcomingTooltip}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onNotifySlotBlocked(block, selectedDate);
                                  }}
                                  className="inline-flex"
                                >
                                  <button
                                    type="button"
                                    disabled
                                    aria-disabled="true"
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold theme-inset border theme-border theme-muted rounded-md opacity-60 cursor-not-allowed whitespace-nowrap"
                                  >
                                    <Lock className="w-3 h-3 shrink-0" />
                                    <span>Starts at {startTimeLabel}</span>
                                  </button>
                                </span>
                              )}

                              {isMissedSlot && (
                                <span
                                  title={missedTooltip}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onNotifySlotBlocked(block, selectedDate);
                                  }}
                                  className="inline-flex"
                                >
                                  <button
                                    type="button"
                                    disabled
                                    aria-disabled="true"
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold theme-inset border border-amber-500/30 text-amber-600 dark:text-amber-300 rounded-md opacity-75 cursor-not-allowed whitespace-nowrap"
                                  >
                                    <Clock className="w-3 h-3 shrink-0" />
                                    <span>Missed / Time Passed</span>
                                  </button>
                                </span>
                              )}

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (isCatchUpOpen) {
                                    setCatchUpBlockId(null);
                                  } else {
                                    setCatchUpBlockId(block.id);
                                    setCatchUpMinutesStr(String(Math.min(180, block.timerMinutes)));
                                    setCatchUpMarkDone(!isCompleted);
                                    setCatchUpNote('');
                                  }
                                }}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap ${
                                  isCatchUpOpen
                                    ? 'btn-accent border-transparent'
                                    : 'theme-inset theme-border theme-text hover:border-accent'
                                }`}
                              >
                                <Clock className="w-3 h-3" />
                                <span>⏱️ Log Missed / Catch-Up Time</span>
                              </button>
                            </div>
                          </div>
                        </div>

                        <div
                          className="flex items-center gap-1 shrink-0 self-end sm:self-start"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => onToggleBlockComplete(block)}
                            className={`tactile-btn px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                              isCompleted
                                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-300'
                                : 'theme-inset theme-border theme-muted hover:opacity-100'
                            }`}
                          >
                            {isCompleted ? 'Done' : 'Mark Done'}
                          </button>
                          <button
                            type="button"
                            aria-label={`Edit ${block.subjectName}`}
                            onClick={() => onEditBlock(block)}
                            className="p-2 theme-muted hover:opacity-100 rounded-md transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${block.subjectName}`}
                            onClick={() => onDeleteBlock(block.id)}
                            className="p-2 theme-muted hover:text-rose-500 rounded-md transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Inline Catch-Up Time Logger */}
                      {isCatchUpOpen && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          onKeyDown={(e) => e.stopPropagation()}
                          className="theme-inset border border-accent/40 rounded-xl p-3.5 space-y-3 cursor-default"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold theme-text">
                              ⏱️ Log Catch-Up / Extra Study Time for {block.subjectName}
                            </span>
                            <button
                              type="button"
                              aria-label="Close catch-up logger"
                              onClick={() => setCatchUpBlockId(null)}
                              className="p-1 theme-muted hover:theme-text rounded"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {[15, 30, 45, 60, 90].map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => setCatchUpMinutesStr(String(preset))}
                                className={`px-2.5 py-1 text-xs font-mono font-semibold rounded-md border transition-colors ${
                                  Number(catchUpMinutesStr) === preset
                                    ? 'btn-accent border-transparent'
                                    : 'theme-surface theme-text hover:border-accent'
                                }`}
                              >
                                +{preset}m
                              </button>
                            ))}
                            <div className="flex items-center gap-1.5 ml-auto">
                              <input
                                type="number"
                                min={1}
                                max={720}
                                aria-label="Custom catch-up minutes"
                                value={catchUpMinutesStr}
                                onChange={(e) => setCatchUpMinutesStr(e.target.value)}
                                className="w-20 px-2.5 py-1 text-xs font-mono tabular-nums theme-surface border rounded-md theme-text"
                              />
                              <span className="text-xs theme-muted">mins</span>
                            </div>
                          </div>

                          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                            <input
                              type="text"
                              maxLength={120}
                              value={catchUpNote}
                              onChange={(e) => setCatchUpNote(e.target.value)}
                              placeholder="Optional note (e.g. Revised missed practice set)"
                              className="flex-1 px-2.5 py-1.5 text-xs theme-surface border rounded-lg theme-text"
                            />
                            <label className="inline-flex items-center gap-2 text-xs font-medium theme-text cursor-pointer select-none whitespace-nowrap">
                              <input
                                type="checkbox"
                                checked={catchUpMarkDone}
                                onChange={(e) => setCatchUpMarkDone(e.target.checked)}
                                className="w-4 h-4 accent-emerald-600 rounded"
                              />
                              <span>Mark slot Done</span>
                            </label>
                            <button
                              type="button"
                              disabled={savingCatchUp}
                              onClick={async () => {
                                const mins = Math.max(
                                  1,
                                  Math.min(720, Math.round(Number(catchUpMinutesStr) || 0)),
                                );
                                setSavingCatchUp(true);
                                try {
                                  await onLogCatchUpTime(
                                    block,
                                    mins,
                                    catchUpMarkDone,
                                    catchUpNote.trim() || undefined,
                                  );
                                  setCatchUpBlockId(null);
                                  setCatchUpNote('');
                                } finally {
                                  setSavingCatchUp(false);
                                }
                              }}
                              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold btn-accent rounded-lg disabled:opacity-50 whitespace-nowrap"
                            >
                              <Save className="w-3.5 h-3.5" />
                              <span>{savingCatchUp ? 'Saving...' : 'Save Catch-Up'}</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Countdown Timer Studio + 5-Min Break + Daily Notes */}
        <div className="xl:col-span-5 space-y-6">
          <div className="theme-surface border rounded-xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-base font-semibold theme-text">
                  {breakActive ? '5-Minute Break Timer' : 'Live Countdown Timer'}
                </h2>
                <p className="text-xs theme-muted truncate">
                  {activeBlock
                    ? `${activeTimerDateIso !== selectedDate ? `${formatShortDateLabel(activeTimerDateIso)} · ` : ''}${activeBlock.subjectName} · ${formatTime12h(activeBlock.startMinutes)} – ${formatTime12h(activeBlock.endMinutes)}`
                    : isViewingFutureDate
                      ? `Scheduled for ${shortSelectedDate} — Locked until scheduled time`
                      : 'Click any subject card to begin'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  aria-pressed={keepScreenAwake}
                  aria-label="🔋 Keep Screen Awake During Timer"
                  title="🔋 Keep Screen Awake During Timer (Default OFF — timer still counts accurately when screen is locked or OFF)"
                  onClick={() => onToggleKeepScreenAwake(!keepScreenAwake)}
                  className={`tactile-btn inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                    keepScreenAwake
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/40'
                      : 'theme-inset theme-muted hover:theme-text'
                  }`}
                >
                  {keepScreenAwake ? (
                    <BatteryCharging className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  ) : (
                    <Battery className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{keepScreenAwake ? 'Awake ON' : 'Awake OFF'}</span>
                </button>
                {activeBlock && !breakActive && (
                  <button
                    type="button"
                    onClick={() => onEditBlock(activeBlock)}
                    className="text-xs font-medium text-accent hover:underline shrink-0"
                  >
                    Change duration
                  </button>
                )}
              </div>
            </div>

            <div className="theme-inset border rounded-xl p-6 text-center space-y-4">
              <div className="countdown-3d-dial relative inline-flex items-center justify-center">
                <svg
                  width="156"
                  height="156"
                  viewBox="0 0 156 156"
                  className="-rotate-90"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="dial-3d-gold-cyan" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#22d3ee" />
                      <stop offset="55%" stopColor="#fbbf24" />
                      <stop offset="100%" stopColor="#f59e0b" />
                    </linearGradient>
                  </defs>
                  <circle
                    cx="78"
                    cy="78"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="7"
                    className="opacity-20"
                  />
                  <circle
                    cx="78"
                    cy="78"
                    r={ringRadius}
                    fill="none"
                    stroke={breakActive ? '#f59e0b' : 'url(#dial-3d-gold-cyan)'}
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className="countdown-3d-arc transition-[stroke-dashoffset] duration-300"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono text-2xl font-semibold tracking-tight theme-text tabular-nums">
                    {breakActive
                      ? formatCountdownHMS(breakSecondsLeft)
                      : formatCountdownHMS(timerSecondsLeft)}
                  </span>
                  <span className="text-[11px] theme-muted mt-0.5">
                    {breakActive
                      ? 'Break countdown'
                      : timerRunning
                        ? 'Counting down'
                        : activeBlock
                          ? 'Paused'
                          : 'Idle'}
                  </span>
                </div>
              </div>
              {(timerRunning || breakActive) && (
                <p className="text-[11px] theme-muted">
                  {keepScreenAwake
                    ? '🔋 Screen wake-lock ON while timer runs'
                    : 'Counts accurately even if your phone screen locks or turns OFF'}
                </p>
              )}

              {breakActive ? (
                <div className="space-y-2.5">
                  <p className="text-xs theme-muted">
                    Main timer paused at{' '}
                    <strong className="font-mono theme-text tabular-nums">
                      {formatCountdownHMS(timerSecondsLeft)}
                    </strong>
                  </p>
                  <button
                    type="button"
                    onClick={onEndBreakAndResume}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold btn-accent rounded-lg transition-colors"
                  >
                    <Play className="w-4 h-4" />
                    <span>End Break &amp; Resume Study</span>
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <span
                      className="inline-flex"
                      title={
                        activeBlock && isActiveTimerStartBlocked
                          ? activeTimerWindow?.status === 'upcoming'
                            ? `Starts on ${formatShortDateLabel(activeTimerDateIso)} at ${formatTime12h(activeBlock.startMinutes)}`
                            : "This session's time has already passed."
                          : !activeBlock && isViewingFutureDate
                            ? `Scheduled for ${shortSelectedDate}`
                            : undefined
                      }
                      onClick={() => {
                        if (activeBlock && isActiveTimerStartBlocked) {
                          onNotifySlotBlocked(activeBlock, activeTimerDateIso);
                        } else if (!activeBlock && isViewingFutureDate && blocks.length > 0) {
                          onNotifySlotBlocked(blocks[0], selectedDate);
                        }
                      }}
                    >
                      <button
                        type="button"
                        disabled={isActiveTimerStartBlocked}
                        onClick={onToggleTimer}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold btn-accent rounded-lg disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                      >
                        {timerRunning ? (
                          <>
                            <Pause className="w-4 h-4" />
                            <span>Pause</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-4 h-4" />
                            <span>
                              {timerSecondsLeft < timerTotalSeconds ? 'Resume' : 'Start'}
                            </span>
                          </>
                        )}
                      </button>
                    </span>

                    <button
                      type="button"
                      disabled={!activeBlock}
                      onClick={onResetTimer}
                      className="tactile-btn inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium theme-surface border theme-text rounded-lg hover:opacity-90 disabled:opacity-45 transition-colors"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Reset</span>
                    </button>
                  </div>

                  {/* Take 5 Min Break option for sessions longer than 60 mins */}
                  {activeBlock && activeBlock.timerMinutes > 60 && (
                    <button
                      type="button"
                      onClick={onStartBreak}
                      className="tactile-btn w-full inline-flex items-center justify-center gap-2 py-2 px-3 text-xs font-semibold bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/35 rounded-lg transition-colors"
                    >
                      <Coffee className="w-3.5 h-3.5" />
                      <span>Take 5 Min Break (Long Session &gt; 60m)</span>
                    </button>
                  )}

                  {activeBlock && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={onEnterFocusMode}
                        className="tactile-btn inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold theme-surface border border-accent/60 text-accent rounded-lg hover:bg-accent-soft transition-colors whitespace-nowrap"
                      >
                        <Maximize2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Focus Mode</span>
                      </button>

                      <button
                        type="button"
                        onClick={onCompleteActiveBlockNow}
                        className="tactile-btn py-2 px-3 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-colors truncate"
                      >
                        Finish &amp; Complete
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Strict Focus Lock Mode Toggle + Attend Live / Recorded Class */}
            <div className="space-y-3 pt-1">
              <div className="theme-inset border rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  {strictFocusEnabled ? (
                    <Lock className="w-4 h-4 text-accent shrink-0" />
                  ) : (
                    <Unlock className="w-4 h-4 theme-muted shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-semibold theme-text truncate">
                      Strict Focus Lock Mode
                    </p>
                    <p className="text-[11px] theme-muted leading-snug">
                      Full-screen lock &amp; distraction alerts counter
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-label="Toggle Strict Focus Lock Mode"
                  aria-checked={strictFocusEnabled}
                  onClick={() => onToggleStrictFocus(!strictFocusEnabled)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    strictFocusEnabled ? 'bg-accent-solid' : 'bg-black/25 dark:bg-white/25'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                      strictFocusEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {(dailyLog?.distractionAlerts ?? 0) > 0 && (
                <div className="flex items-center justify-between px-3 py-2 rounded-lg theme-inset border text-xs">
                  <span className="inline-flex items-center gap-1.5 theme-muted">
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>Distraction Alerts Today</span>
                  </span>
                  <span className="font-mono font-bold text-amber-400 tabular-nums">
                    {dailyLog?.distractionAlerts}
                  </span>
                </div>
              )}

              <button
                type="button"
                disabled={classModeActive}
                onClick={onAttendLiveClass}
                className="tactile-btn w-full inline-flex items-center justify-center gap-2 py-2.5 px-3.5 text-xs font-semibold theme-inset border border-accent/45 text-accent rounded-xl hover:bg-accent-soft disabled:opacity-50 transition-colors"
              >
                <GraduationCap className="w-4 h-4 shrink-0" />
                <span>
                  {classModeActive
                    ? 'Class Mode Already Active'
                    : '+ Attend Live / Recorded Class'}
                </span>
              </button>

              {/* Alarm Tunes & Mind-Fresh Focus Sounds Panel (100% Offline Web Audio) */}
              <div className="theme-inset border rounded-xl p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Bell className="w-4 h-4 text-accent shrink-0" />
                    <span className="text-xs font-bold theme-text truncate">
                      Alarm &amp; Mind-Fresh Focus Sounds
                    </span>
                  </div>
                  <span className="text-[11px] font-mono tabular-nums theme-muted">
                    {alarmVolume}% vol
                  </span>
                </div>

                {/* Completion Tune Picker + Test */}
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold theme-muted">
                    Timer Completion Alarm
                  </label>
                  <div className="flex items-center gap-1.5">
                    <select
                      aria-label="Timer completion alarm tune"
                      value={alarmTune}
                      onChange={(e) => onChangeAlarmTune(e.target.value as AlarmTuneId)}
                      className="flex-1 min-w-0 px-2.5 py-1.5 text-xs theme-surface border rounded-lg theme-text"
                    >
                      {ALARM_TUNES.map((tune) => (
                        <option key={tune.id} value={tune.id} className="text-slate-900 bg-white">
                          {tune.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        if (testingAlarm) {
                          stopAlarmLoop();
                          setTestingAlarm(false);
                        } else {
                          setTestingAlarm(true);
                          previewAlarmTune(alarmTune, Math.max(15, alarmVolume), () => {
                            setTestingAlarm(false);
                          });
                        }
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border whitespace-nowrap shrink-0 ${
                        testingAlarm
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'theme-surface theme-text hover:border-accent'
                      }`}
                    >
                      {testingAlarm ? (
                        <>
                          <Square className="w-3 h-3" />
                          <span>Stop</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3 h-3 text-accent" />
                          <span>Test</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Ambient Mind-Fresh Focus Sound + Loop Toggle + Test */}
                <div className="space-y-1.5 pt-2 border-t theme-border">
                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold theme-muted">
                      <Waves className="w-3.5 h-3.5 text-accent" />
                      <span>Mind-Fresh Focus Sound</span>
                    </label>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={ambientEnabled && ambientSound !== 'none'}
                      aria-label="Toggle mind-fresh ambient focus sound"
                      onClick={() => {
                        if (!ambientEnabled && ambientSound === 'none') {
                          onChangeAmbientSound('flowing-river');
                          onToggleAmbientEnabled(true);
                        } else {
                          onToggleAmbientEnabled(!ambientEnabled);
                        }
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-bold rounded-full border transition-colors ${
                        ambientEnabled && ambientSound !== 'none'
                          ? 'bg-emerald-500/20 text-emerald-500 border-emerald-500/40'
                          : 'theme-surface theme-muted'
                      }`}
                    >
                      <span>{ambientEnabled && ambientSound !== 'none' ? 'Loop ON' : 'Loop OFF'}</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <select
                      aria-label="Mind-fresh ambient focus sound"
                      value={ambientSound}
                      onChange={(e) => {
                        const next = e.target.value as AmbientFocusSoundId;
                        onChangeAmbientSound(next);
                        if (next === 'none' && ambientEnabled) {
                          onToggleAmbientEnabled(false);
                        }
                      }}
                      className="flex-1 min-w-0 px-2.5 py-1.5 text-xs theme-surface border rounded-lg theme-text"
                    >
                      {AMBIENT_FOCUS_SOUNDS.map((sound) => (
                        <option key={sound.id} value={sound.id} className="text-slate-900 bg-white">
                          {sound.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={ambientSound === 'none'}
                      onClick={() => {
                        if (testingAmbient) {
                          stopAmbientFocusLoop();
                          setTestingAmbient(false);
                        } else {
                          setTestingAmbient(true);
                          previewAmbientFocusSound(
                            ambientSound,
                            Math.max(20, alarmVolume),
                            () => setTestingAmbient(false),
                          );
                        }
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border whitespace-nowrap shrink-0 disabled:opacity-45 ${
                        testingAmbient
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'theme-surface theme-text hover:border-accent'
                      }`}
                    >
                      {testingAmbient ? (
                        <>
                          <Square className="w-3 h-3" />
                          <span>Stop</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3 h-3 text-accent" />
                          <span>Test</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Compact Volume Slider + Mute/Unmute Toggle */}
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    aria-label={alarmVolume === 0 ? 'Unmute sound' : 'Mute sound'}
                    onClick={onToggleSoundMute}
                    className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-md border whitespace-nowrap shrink-0 ${
                      alarmVolume === 0
                        ? 'bg-rose-500/15 border-rose-500/40 text-rose-500'
                        : 'theme-surface theme-text hover:border-accent'
                    }`}
                  >
                    {alarmVolume === 0 ? (
                      <VolumeX className="w-3.5 h-3.5" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                    <span>{alarmVolume === 0 ? 'Muted' : 'Mute'}</span>
                  </button>
                  <input
                    type="range"
                    aria-label="Alarm and focus sound volume"
                    min={0}
                    max={100}
                    step={5}
                    value={alarmVolume}
                    onChange={(e) => onChangeAlarmVolume(Number(e.target.value))}
                    onMouseUp={(e) =>
                      onCommitAlarmVolume(Number((e.target as HTMLInputElement).value))
                    }
                    onTouchEnd={(e) =>
                      onCommitAlarmVolume(Number((e.target as HTMLInputElement).value))
                    }
                    onKeyUp={(e) =>
                      onCommitAlarmVolume(Number((e.target as HTMLInputElement).value))
                    }
                    className="flex-1 accent-indigo-600 cursor-pointer"
                  />
                </div>

                {/* Notification Bar Timer Controls Toggle */}
                <div className="pt-2 border-t theme-border flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <BellRing className="w-3.5 h-3.5 text-accent shrink-0" />
                    <span className="text-[11px] font-semibold theme-text truncate">
                      Notification Bar Timer Alerts
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={notifTimerEnabled}
                    aria-label="Toggle notification bar timer alerts"
                    onClick={onToggleNotifTimer}
                    className={`px-2.5 py-0.5 text-[11px] font-bold rounded-full border transition-colors whitespace-nowrap shrink-0 ${
                      notifTimerEnabled
                        ? 'bg-emerald-500/20 text-emerald-500 border-emerald-500/40'
                        : 'theme-surface theme-muted'
                    }`}
                  >
                    {notifTimerEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Daily Notes Card */}
          <div className="theme-surface border rounded-xl p-6 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold theme-text">
                  Daily Notes
                </h2>
                <p className="text-xs theme-muted">
                  Study log, weak areas, or revision targets for {selectedDate}
                </p>
              </div>
              <button
                type="button"
                disabled={savingNotes}
                onClick={() => void handleSaveNotesClick()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold btn-accent rounded-lg disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingNotes ? 'Saving...' : notesSavedNotice ? 'Saved' : 'Save Notes'}</span>
              </button>
            </div>

            <textarea
              rows={5}
              maxLength={2000}
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              onBlur={() => {
                if (notesDraft !== (dailyLog?.notes ?? '')) {
                  void handleSaveNotesClick();
                }
              }}
              placeholder="Write formulas revised, chapters completed, mock observations, or targets for tomorrow..."
              className="w-full text-sm theme-inset border rounded-lg p-3.5 theme-text placeholder:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 resize-y"
            />
          </div>
        </div>
      </div>

      {/* 4. 7-Day Daily Study Hours Stacked Bar Chart */}
      <WeeklyStudyChart
        selectedDate={selectedDate}
        dayTemplates={dayTemplates}
        dailyLogs={dailyLogs}
        studyStreak={studyStreak}
      />
    </div>
  );
};
