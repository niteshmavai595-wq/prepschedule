import React, { useState } from 'react';
import { BellRing, Calendar, CheckCircle2, Coffee, X } from 'lucide-react';
import {
  DailyScheduleBlock,
  SUBJECT_COLORS,
  SubjectColor,
} from '../types/timetable';
import {
  LIFETIME_YEARS,
  MAX_DATE_ISO,
  MIN_DATE_ISO,
  MONTH_LABELS,
  addDaysIso,
  formatDateHuman,
  getSundaysInMonth,
  getTodayClampedIso,
  getWeekDatesFromIso,
} from '../utils/calendar2026_2027';

// --- Block Editor Modal (Add / Edit Daily Schedule Block) ---
interface BlockEditorModalProps {
  selectedDate: string;
  initialBlock: DailyScheduleBlock | null;
  onClose: () => void;
  onSave: (
    block: DailyScheduleBlock,
    scope: 'date' | 'default',
  ) => Promise<void>;
}

function minutesToInputTime(mins: number): string {
  const clamped = Math.max(0, Math.min(1439, Math.round(mins)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function inputTimeToMinutes(val: string): number {
  const [h, m] = val.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export const BlockEditorModal: React.FC<BlockEditorModalProps> = ({
  selectedDate,
  initialBlock,
  onClose,
  onSave,
}) => {
  const [subjectName, setSubjectName] = useState(initialBlock?.subjectName ?? '');
  const [startStr, setStartStr] = useState(
    minutesToInputTime(initialBlock?.startMinutes ?? 540),
  );
  const [endStr, setEndStr] = useState(
    minutesToInputTime(initialBlock?.endMinutes ?? 600),
  );
  const [timerMinutes, setTimerMinutes] = useState(
    initialBlock?.timerMinutes ?? 60,
  );
  const [color, setColor] = useState<SubjectColor>(initialBlock?.color ?? 'cobalt');
  const [note, setNote] = useState(initialBlock?.note ?? '');
  const [saveScope, setSaveScope] = useState<'date' | 'default'>('date');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleStartChange = (val: string) => {
    setStartStr(val);
    const s = inputTimeToMinutes(val);
    const e = inputTimeToMinutes(endStr);
    if (e > s) {
      setTimerMinutes(e - s);
    }
  };

  const handleEndChange = (val: string) => {
    setEndStr(val);
    const s = inputTimeToMinutes(startStr);
    const e = inputTimeToMinutes(val);
    if (e > s) {
      setTimerMinutes(e - s);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectName.trim()) {
      setError('Please enter a subject name.');
      return;
    }
    const startMinutes = inputTimeToMinutes(startStr);
    const endMinutes = inputTimeToMinutes(endStr);
    if (endMinutes <= startMinutes) {
      setError('End time must be after start time.');
      return;
    }
    if (timerMinutes < 1 || timerMinutes > 720) {
      setError('Timer duration must be between 1 and 720 minutes.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await onSave(
        {
          id: initialBlock?.id ?? `blk_${Date.now()}`,
          subjectName: subjectName.trim().slice(0, 100),
          startMinutes,
          endMinutes,
          timerMinutes: Math.round(timerMinutes),
          color,
          note: note.trim().slice(0, 200),
        },
        saveScope,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save block.');
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="block-editor-title"
        className="theme-surface border rounded-xl w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-xl"
      >
        <div className="px-6 py-4 border-b theme-border flex items-center justify-between">
          <h2 id="block-editor-title" className="text-base font-semibold theme-text">
            {initialBlock ? 'Edit Subject Block' : 'Add Subject Block'}
          </h2>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="p-1.5 theme-muted hover:opacity-100 rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold theme-text">
              Subject Name
            </label>
            <input
              type="text"
              required
              maxLength={100}
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              placeholder="e.g. Advance Maths or Sunday Mock Test"
              className="w-full px-3 py-2 text-sm theme-inset border rounded-lg theme-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold theme-text">
                Start Time
              </label>
              <input
                type="time"
                required
                value={startStr}
                onChange={(e) => handleStartChange(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums theme-inset border rounded-lg theme-text"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold theme-text">
                End Time
              </label>
              <input
                type="time"
                required
                value={endStr}
                onChange={(e) => handleEndChange(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums theme-inset border rounded-lg theme-text"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold theme-text">
                Countdown Timer Duration (minutes)
              </label>
              <span className="font-mono text-xs theme-muted tabular-nums">
                {Math.floor(timerMinutes / 60)}h {timerMinutes % 60}m
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {[30, 45, 60, 90, 120, 180, 200].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setTimerMinutes(preset)}
                  className={`px-2.5 py-1 text-xs font-mono tabular-nums rounded-md border transition-colors ${
                    timerMinutes === preset
                      ? 'border-accent bg-accent-soft theme-text font-semibold'
                      : 'theme-border theme-muted hover:opacity-100'
                  }`}
                >
                  {preset >= 60 && preset % 60 === 0
                    ? `${preset / 60} hr${preset > 60 ? 's' : ''}`
                    : `${preset}m`}
                </button>
              ))}
            </div>
            <input
              type="number"
              min={1}
              max={720}
              value={timerMinutes}
              onChange={(e) => setTimerMinutes(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums theme-inset border rounded-lg theme-text"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold theme-text">
              Topic / Focus Note
            </label>
            <input
              type="text"
              maxLength={200}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Chapters, drills, or mock test focus..."
              className="w-full px-3 py-2 text-sm theme-inset border rounded-lg theme-text"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold theme-text">
              Color Marker
            </label>
            <div className="grid grid-cols-4 gap-2">
              {SUBJECT_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setColor(c.id)}
                  className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors ${
                    color === c.id
                      ? 'border-accent bg-accent-soft theme-text'
                      : 'theme-border theme-muted'
                  }`}
                >
                  <span className={`w-3 h-3 rounded-xs shrink-0 ${c.swatch}`} />
                  <span className="truncate">{c.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <span className="block text-xs font-semibold theme-text">
              Apply Changes To
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSaveScope('date')}
                className={`p-2.5 rounded-lg border text-left transition-colors ${
                  saveScope === 'date'
                    ? 'border-accent bg-accent-soft'
                    : 'theme-border'
                }`}
              >
                <span className="block text-xs font-semibold theme-text">
                  This Date Only
                </span>
                <span className="block text-[11px] theme-muted">
                  {formatDateHuman(selectedDate)}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setSaveScope('default')}
                className={`p-2.5 rounded-lg border text-left transition-colors ${
                  saveScope === 'default'
                    ? 'border-accent bg-accent-soft'
                    : 'theme-border'
                }`}
              >
                <span className="block text-xs font-semibold theme-text">
                  Default Daily Template
                </span>
                <span className="block text-[11px] theme-muted">
                  All future uncustomized calendar dates
                </span>
              </button>
            </div>
          </div>

          {error && <p className="text-xs text-rose-500 font-medium">{error}</p>}

          <div className="pt-3 border-t theme-border flex justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium theme-inset border rounded-lg hover:opacity-90"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium btn-accent rounded-lg disabled:opacity-50"
            >
              {submitting ? 'Saving...' : 'Save Block'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// --- Copy Schedule Template Modal (to any Lifetime Date / Week / Sundays) ---
interface CopyScheduleModalProps {
  sourceDate: string;
  onClose: () => void;
  onCopyToDates: (targetDates: string[]) => Promise<void>;
}

export const CopyScheduleModal: React.FC<CopyScheduleModalProps> = ({
  sourceDate,
  onClose,
  onCopyToDates,
}) => {
  const defaultTomorrow = addDaysIso(sourceDate || getTodayClampedIso(), 1);
  const [mode, setMode] = useState<'single' | 'week' | 'sundays'>('single');
  const [targetDate, setTargetDate] = useState(defaultTomorrow);
  const [targetYear, setTargetYear] = useState(Number(defaultTomorrow.slice(0, 4)) || new Date().getFullYear());
  const [targetMonthNum, setTargetMonthNum] = useState(Number(defaultTomorrow.slice(5, 7)) || 1);
  const [submitting, setSubmitting] = useState(false);

  const previewTargetDates = (() => {
    if (mode === 'single') return [targetDate];
    if (mode === 'week') return getWeekDatesFromIso(targetDate);
    return getSundaysInMonth(targetYear, targetMonthNum);
  })();

  const handleCopy = async () => {
    if (previewTargetDates.length === 0) return;
    setSubmitting(true);
    try {
      await onCopyToDates(previewTargetDates);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="copy-schedule-title"
        className="theme-surface border rounded-xl w-full max-w-md shadow-xl"
      >
        <div className="px-6 py-4 border-b theme-border flex items-center justify-between">
          <h2 id="copy-schedule-title" className="text-base font-semibold theme-text">
            Copy Schedule Template
          </h2>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="p-1.5 theme-muted hover:opacity-100 rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-xs theme-muted">
            Copy your schedule from{' '}
            <strong className="theme-text">
              {formatDateHuman(sourceDate)}
            </strong>{' '}
            to any future date, week, or Sunday series (2020–2085).
          </p>

          <div className="grid grid-cols-3 gap-1 p-1 theme-inset rounded-lg border">
            {(
              [
                { id: 'single', label: 'Single Date' },
                { id: 'week', label: 'Full Week' },
                { id: 'sundays', label: 'Sundays' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMode(opt.id)}
                className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                  mode === opt.id
                    ? 'theme-surface theme-text shadow-xs border'
                    : 'theme-muted'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {mode === 'sundays' ? (
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold theme-text">
                Select Month &amp; Year
              </label>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={targetMonthNum}
                  onChange={(e) => setTargetMonthNum(Number(e.target.value))}
                  className="px-3 py-2 text-sm theme-inset border rounded-lg theme-text"
                >
                  {MONTH_LABELS.map((m) => (
                    <option key={m.month} value={m.month} className="text-slate-900 bg-white">
                      {m.name}
                    </option>
                  ))}
                </select>
                <select
                  value={targetYear}
                  onChange={(e) => setTargetYear(Number(e.target.value))}
                  className="px-3 py-2 text-sm font-mono theme-inset border rounded-lg theme-text"
                >
                  {LIFETIME_YEARS.map((y) => (
                    <option key={y} value={y} className="text-slate-900 bg-white">
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold theme-text">
                {mode === 'week' ? 'Any Date in Target Week' : 'Target Date'}
              </label>
              <input
                type="date"
                min={MIN_DATE_ISO}
                max={MAX_DATE_ISO}
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums theme-inset border rounded-lg theme-text"
              />
            </div>
          )}

          <div className="theme-inset border rounded-lg p-3 flex items-center gap-2.5 text-xs theme-muted">
            <Calendar className="w-4 h-4 text-accent shrink-0" />
            <span>
              Will apply this schedule to{' '}
              <strong className="font-mono tabular-nums theme-text">
                {previewTargetDates.length}
              </strong>{' '}
              {previewTargetDates.length === 1 ? 'date' : 'dates'}.
            </span>
          </div>

          <div className="pt-2 flex justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium theme-inset border rounded-lg"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting || previewTargetDates.length === 0}
              onClick={() => void handleCopy()}
              className="px-4 py-2 text-sm font-medium btn-accent rounded-lg disabled:opacity-50"
            >
              {submitting ? 'Copying...' : 'Copy Schedule'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// --- Time's Up Alarm Modal ---
interface AlarmAlertModalProps {
  subjectName: string;
  durationMinutes: number;
  scorePercent: number;
  onStopAlarm: () => void;
}

export const AlarmAlertModal: React.FC<AlarmAlertModalProps> = ({
  subjectName,
  durationMinutes,
  scorePercent,
  onStopAlarm,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="alarm-alert-title"
        className="theme-surface border-2 border-emerald-500 rounded-2xl w-full max-w-md p-6 text-center space-y-5 shadow-2xl"
      >
        <div className="mx-auto w-14 h-14 rounded-full bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
          <BellRing className="w-7 h-7 animate-bounce" />
        </div>

        <div className="space-y-1.5">
          <h2 id="alarm-alert-title" className="text-xl font-bold theme-text">
            Time&apos;s up! Subject completed!
          </h2>
          <p className="text-sm theme-muted">
            <strong className="theme-text">{subjectName}</strong>{' '}
            ({durationMinutes} mins) has been marked completed for today.
          </p>
        </div>

        <div className="theme-inset border rounded-xl p-3.5 flex items-center justify-center gap-2 text-sm">
          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          <span className="theme-muted">
            Updated Daily Score:{' '}
            <strong className="font-mono tabular-nums theme-text">
              {scorePercent}%
            </strong>
          </span>
        </div>

        <button
          type="button"
          onClick={onStopAlarm}
          className="w-full py-3 px-5 text-sm font-semibold bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white rounded-xl transition-colors shadow-sm"
        >
          Stop Alarm
        </button>
      </div>
    </div>
  );
};

// --- 5-Minute Break Finished Modal ---
interface BreakFinishedModalProps {
  subjectName: string;
  onResumeStudy: () => void;
  onDismiss: () => void;
}

export const BreakFinishedModal: React.FC<BreakFinishedModalProps> = ({
  subjectName,
  onResumeStudy,
  onDismiss,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="break-alert-title"
        className="theme-surface border-2 border-amber-500 rounded-2xl w-full max-w-md p-6 text-center space-y-5 shadow-2xl"
      >
        <div className="mx-auto w-14 h-14 rounded-full bg-amber-500/15 text-amber-500 flex items-center justify-center">
          <Coffee className="w-7 h-7 animate-bounce" />
        </div>

        <div className="space-y-1.5">
          <h2 id="break-alert-title" className="text-xl font-bold theme-text">
            5-Minute Break Complete!
          </h2>
          <p className="text-sm theme-muted">
            Time to resume your <strong className="theme-text">{subjectName}</strong> study session.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={onDismiss}
            className="flex-1 py-2.5 px-4 text-sm font-medium theme-inset border rounded-xl hover:opacity-90 transition-colors"
          >
            Stop Chime
          </button>
          <button
            type="button"
            onClick={onResumeStudy}
            className="flex-1 py-2.5 px-4 text-sm font-semibold btn-accent rounded-xl transition-colors"
          >
            Resume Study Timer
          </button>
        </div>
      </div>
    </div>
  );
};
