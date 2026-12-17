import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  FileCheck2,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  CustomCalendarEvent,
  DailyLog,
  DayTemplate,
  MockTestLog,
  sanitizePlainText,
} from '../types/timetable';
import {
  LIFETIME_YEARS,
  MAX_DATE_ISO,
  MAX_YEAR,
  MIN_DATE_ISO,
  MIN_YEAR,
  MONTH_LABELS,
  getHolidaysForDate,
  getHolidaysInMonth,
  getMonthCalendarGrid,
  getMonthsForYear,
  getTodayClampedIso,
  getUpcomingHolidays,
} from '../utils/calendar2026_2027';

interface Calendar2026_2027ViewProps {
  selectedDate: string;
  onSelectDateAndOpen: (iso: string) => void;
  dayTemplates: Record<string, DayTemplate>;
  dailyLogs: Record<string, DailyLog>;
  mockTests: Record<string, MockTestLog>;
  customEvents: CustomCalendarEvent[];
  onSaveCustomEvents: (events: CustomCalendarEvent[]) => Promise<void>;
  onOpenCopyModal: () => void;
}

export const Calendar2026_2027View: React.FC<Calendar2026_2027ViewProps> = ({
  selectedDate,
  onSelectDateAndOpen,
  dayTemplates,
  dailyLogs,
  mockTests,
  customEvents,
  onSaveCustomEvents,
  onOpenCopyModal,
}) => {
  const initialYear = Math.max(
    MIN_YEAR,
    Math.min(MAX_YEAR, Number(selectedDate.slice(0, 4)) || new Date().getFullYear()),
  );
  const initialMonth = Math.max(1, Math.min(12, Number(selectedDate.slice(5, 7)) || 1));

  const [viewYear, setViewYear] = useState(initialYear);
  const [viewMonth, setViewMonth] = useState(initialMonth);
  const [showEventForm, setShowEventForm] = useState(false);
  const [newEventDate, setNewEventDate] = useState(selectedDate);
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventType, setNewEventType] = useState<'exam' | 'holiday'>('exam');
  const [savingEvent, setSavingEvent] = useState(false);

  const todayIso = getTodayClampedIso();
  const activeMonthKey = `${viewYear}-${String(viewMonth).padStart(2, '0')}`;
  const activeMonthObj =
    MONTH_LABELS.find((m) => m.month === viewMonth) ?? MONTH_LABELS[0];
  const yearMonthOptions = useMemo(() => getMonthsForYear(viewYear), [viewYear]);

  const cells = useMemo(
    () => getMonthCalendarGrid(viewYear, viewMonth),
    [viewYear, viewMonth],
  );

  const monthHolidays = useMemo(
    () => getHolidaysInMonth(viewYear, viewMonth, customEvents),
    [viewYear, viewMonth, customEvents],
  );

  const upcomingHolidays = useMemo(
    () => getUpcomingHolidays(todayIso, customEvents, 8),
    [todayIso, customEvents],
  );

  const goPrevMonth = () => {
    if (viewYear === MIN_YEAR && viewMonth === 1) return;
    if (viewMonth === 1) {
      setViewYear((y) => Math.max(MIN_YEAR, y - 1));
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewYear === MAX_YEAR && viewMonth === 12) return;
    if (viewMonth === 12) {
      setViewYear((y) => Math.min(MAX_YEAR, y + 1));
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleJumpToday = () => {
    setViewYear(Number(todayIso.slice(0, 4)));
    setViewMonth(Number(todayIso.slice(5, 7)));
  };

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = sanitizePlainText(newEventTitle, 100);
    if (!cleanTitle || !/^\d{4}-\d{2}-\d{2}$/.test(newEventDate)) return;
    if (newEventDate < MIN_DATE_ISO || newEventDate > MAX_DATE_ISO) return;
    setSavingEvent(true);
    try {
      const next: CustomCalendarEvent[] = [
        ...customEvents,
        {
          id: `evt_${Date.now()}`,
          date: newEventDate,
          title: cleanTitle,
          type: newEventType,
        },
      ].slice(0, 100);
      await onSaveCustomEvents(next);
      setNewEventTitle('');
      setShowEventForm(false);
    } finally {
      setSavingEvent(false);
    }
  };

  const handleDeleteCustomEvent = async (id: string) => {
    await onSaveCustomEvents(customEvents.filter((ev) => ev.id !== id));
  };

  // Compute Monthly & Lifetime Study Progress Metrics
  const stats = useMemo(() => {
    const allLogs = Object.values(dailyLogs);
    const monthLogs = allLogs.filter((l) => l.date.startsWith(activeMonthKey));
    const monthActiveDays = monthLogs.filter((l) => l.completedCount > 0).length;
    const monthStudyHours =
      Math.round(
        (monthLogs.reduce((sum, l) => sum + l.completedMinutes, 0) / 60) * 10,
      ) / 10;
    const monthAvgScore =
      monthLogs.length > 0
        ? Math.round(
            monthLogs.reduce((sum, l) => sum + l.scorePercent, 0) / monthLogs.length,
          )
        : 0;
    const totalStudyHoursAll =
      Math.round(
        (allLogs.reduce((sum, l) => sum + l.completedMinutes, 0) / 60) * 10,
      ) / 10;

    return {
      monthActiveDays,
      monthStudyHours,
      monthAvgScore,
      totalStudyHoursAll,
    };
  }, [dailyLogs, activeMonthKey]);

  return (
    <div className="space-y-6">
      {/* Header + Lifetime Month/Year Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl font-bold theme-text">
            Lifetime Study &amp; Indian Exam Calendar
          </h1>
          <p className="text-sm theme-muted">
            Browse any month or year ({MIN_YEAR}–{MAX_YEAR}), track Indian festivals, mark exam dates, or log mock tests.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border theme-surface overflow-hidden">
            <button
              type="button"
              aria-label="Previous month"
              disabled={viewYear === MIN_YEAR && viewMonth === 1}
              onClick={goPrevMonth}
              className="p-2 theme-text hover:opacity-80 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <select
              aria-label="Select month"
              value={viewMonth}
              onChange={(e) => setViewMonth(Number(e.target.value))}
              className="px-2.5 py-1.5 text-sm font-semibold bg-transparent theme-text focus:outline-none"
            >
              {MONTH_LABELS.map((m) => (
                <option key={m.month} value={m.month} className="text-slate-900 bg-white">
                  {m.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Select year"
              value={viewYear}
              onChange={(e) => setViewYear(Number(e.target.value))}
              className="px-2.5 py-1.5 text-sm font-mono font-semibold bg-transparent theme-text border-l theme-border focus:outline-none"
            >
              {LIFETIME_YEARS.map((y) => (
                <option key={y} value={y} className="text-slate-900 bg-white">
                  {y}
                </option>
              ))}
            </select>
            <button
              type="button"
              aria-label="Next month"
              disabled={viewYear === MAX_YEAR && viewMonth === 12}
              onClick={goNextMonth}
              className="p-2 theme-text hover:opacity-80 disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleJumpToday}
            className="px-3 py-2 text-xs font-semibold theme-surface border rounded-lg theme-text hover:border-accent"
          >
            Today
          </button>

          <button
            type="button"
            onClick={() => setShowEventForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold theme-surface border rounded-lg theme-text hover:border-accent whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Exam / Holiday</span>
          </button>

          <button
            type="button"
            onClick={onOpenCopyModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold btn-accent rounded-lg whitespace-nowrap"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copy Schedule to Future Dates</span>
          </button>
        </div>
      </div>

      {/* Add Custom Exam / Personal Holiday Inline Panel */}
      {showEventForm && (
        <form
          onSubmit={(e) => void handleAddEvent(e)}
          className="theme-surface border border-accent rounded-xl p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold theme-text">
              + Add Custom Exam Date or Personal Holiday ({MIN_YEAR}–{MAX_YEAR})
            </h2>
            <button
              type="button"
              onClick={() => setShowEventForm(false)}
              className="text-xs theme-muted hover:theme-text"
            >
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <input
              type="date"
              min={MIN_DATE_ISO}
              max={MAX_DATE_ISO}
              required
              value={newEventDate}
              onChange={(e) => setNewEventDate(e.target.value)}
              className="px-3 py-2 text-xs font-mono theme-inset border rounded-lg theme-text"
            />
            <input
              type="text"
              required
              maxLength={100}
              value={newEventTitle}
              onChange={(e) => setNewEventTitle(e.target.value)}
              placeholder="e.g. SSC CGL Exam / Personal Holiday"
              className="sm:col-span-2 px-3 py-2 text-xs theme-inset border rounded-lg theme-text"
            />
            <div className="flex items-center gap-2">
              <select
                value={newEventType}
                onChange={(e) =>
                  setNewEventType(e.target.value === 'holiday' ? 'holiday' : 'exam')
                }
                className="flex-1 px-2.5 py-2 text-xs theme-inset border rounded-lg theme-text"
              >
                <option value="exam" className="text-slate-900 bg-white">
                  Exam Date
                </option>
                <option value="holiday" className="text-slate-900 bg-white">
                  Personal Holiday
                </option>
              </select>
              <button
                type="submit"
                disabled={savingEvent || !newEventTitle.trim()}
                className="px-3.5 py-2 text-xs font-semibold btn-accent rounded-lg disabled:opacity-50"
              >
                {savingEvent ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* 4-Column Monthly & Lifetime Progress Summary */}
      <div className="theme-surface border rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-black/10 dark:divide-white/10">
        <div className="p-4 sm:p-5 space-y-1">
          <p className="text-xs font-medium theme-muted">
            {activeMonthObj.short} {viewYear} Active Days
          </p>
          <p className="font-mono text-2xl font-semibold theme-text tabular-nums">
            {stats.monthActiveDays} days
          </p>
        </div>
        <div className="p-4 sm:p-5 space-y-1">
          <p className="text-xs font-medium theme-muted">
            {activeMonthObj.short} {viewYear} Study Hours
          </p>
          <p className="font-mono text-2xl font-semibold theme-text tabular-nums">
            {stats.monthStudyHours} hrs
          </p>
        </div>
        <div className="p-4 sm:p-5 space-y-1">
          <p className="text-xs font-medium theme-muted">
            {activeMonthObj.short} {viewYear} Avg Score
          </p>
          <p className="font-mono text-2xl font-semibold theme-text tabular-nums">
            {stats.monthAvgScore}%
          </p>
        </div>
        <div className="p-4 sm:p-5 space-y-1">
          <p className="text-xs font-medium theme-muted">
            Lifetime Total Hours
          </p>
          <p className="font-mono text-2xl font-semibold theme-text tabular-nums">
            {stats.totalStudyHoursAll} hrs
          </p>
        </div>
      </div>

      {/* Month Strip Quick Switcher for Active Year */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {yearMonthOptions.map((m) => (
          <button
            key={m.key}
            type="button"
            onClick={() => setViewMonth(m.month)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
              viewMonth === m.month
                ? 'btn-accent font-semibold'
                : 'theme-surface border theme-muted hover:opacity-100'
            }`}
          >
            {m.shortLabel}
          </button>
        ))}
      </div>

      {/* Full Month Grid */}
      <div className="theme-surface border rounded-xl overflow-hidden">
        <div className="grid grid-cols-7 border-b theme-border theme-inset text-xs font-semibold">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
            <div
              key={d}
              className={`py-2.5 px-2 text-center border-r last:border-r-0 theme-border ${
                d === 'Sun'
                  ? 'text-amber-600 dark:text-amber-300 bg-amber-500/10'
                  : 'theme-muted'
              }`}
            >
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {cells.map((cell, idx) => {
            if (!cell) {
              return (
                <div
                  key={`empty_${idx}`}
                  className="min-h-[88px] sm:min-h-[112px] border-r border-b theme-border opacity-40 theme-inset"
                />
              );
            }

            const isSelected = cell.iso === selectedDate;
            const isToday = cell.iso === todayIso;
            const log = dailyLogs[cell.iso];
            const mock = mockTests[cell.iso];
            const hasMock = Boolean(mock?.enabled);
            const hasCustom = Boolean(dayTemplates[cell.iso]);
            const dayEvents = getHolidaysForDate(cell.iso, customEvents);

            return (
              <button
                key={cell.iso}
                type="button"
                disabled={!cell.inRange}
                onClick={() => onSelectDateAndOpen(cell.iso)}
                className={`min-h-[88px] sm:min-h-[112px] p-1.5 sm:p-2.5 border-r border-b theme-border text-left flex flex-col justify-between transition-colors ${
                  !cell.inRange
                    ? 'opacity-35 cursor-not-allowed theme-inset'
                    : cell.isSunday
                      ? 'bg-amber-500/10 hover:bg-amber-500/20'
                      : 'hover:bg-black/5 dark:hover:bg-white/5'
                } ${isSelected ? 'ring-2 ring-inset ring-blue-500' : ''}`}
              >
                <div className="flex items-center justify-between gap-1 w-full">
                  <span
                    className={`font-mono text-xs sm:text-sm font-semibold tabular-nums ${
                      isToday
                        ? 'px-1.5 py-0.5 rounded bg-accent-solid'
                        : cell.isSunday
                          ? 'text-amber-600 dark:text-amber-300'
                          : 'theme-text'
                    }`}
                  >
                    {cell.dayNumber}
                  </span>
                  {hasCustom && (
                    <span className="text-[10px] font-medium text-accent hidden sm:inline">
                      Custom
                    </span>
                  )}
                </div>

                <div className="space-y-1 w-full">
                  {dayEvents.slice(0, 2).map((ev) => (
                    <span
                      key={ev.id}
                      className={`block px-1 py-0.5 rounded text-[10px] font-semibold truncate ${
                        ev.kind === 'exam'
                          ? 'bg-cyan-500/20 text-cyan-700 dark:text-cyan-300'
                          : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {ev.kind === 'exam' ? '📝 ' : '🪔 '}
                      {ev.title}
                    </span>
                  ))}

                  {cell.isSunday && cell.inRange && (
                    <span className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-amber-500/15 text-[10px] font-semibold text-amber-700 dark:text-amber-300 leading-tight max-w-full">
                      <Sparkles className="w-2.5 h-2.5 shrink-0 hidden sm:inline" />
                      <span className="truncate">Sunday Revision</span>
                    </span>
                  )}

                  {hasMock && cell.inRange && (
                    <span className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-accent-soft text-[10px] font-semibold text-accent leading-tight max-w-full">
                      <FileCheck2 className="w-2.5 h-2.5 shrink-0 hidden sm:inline" />
                      <span className="truncate">
                        Mock Test{mock.totalMarks > 0 ? ` (${mock.percentage.toFixed(0)}%)` : ''}
                      </span>
                    </span>
                  )}

                  {log && log.completedCount > 0 && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[10px] font-mono tabular-nums theme-muted">
                        <span>{log.scorePercent}%</span>
                        <span>
                          {log.completedCount}/{log.totalBlocks}
                        </span>
                      </div>
                      <div className="h-1 bg-black/10 dark:bg-white/15 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full"
                          style={{ width: `${log.scorePercent}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {log?.notes && (
                    <span className="block text-[10px] theme-muted truncate">
                      Note saved
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Indian Holidays & Upcoming Festivals / Custom Exams Footer Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="theme-surface border rounded-xl p-4 space-y-2.5">
          <h2 className="text-sm font-bold theme-text">
            {activeMonthObj.name} {viewYear} Holidays &amp; Events ({monthHolidays.length})
          </h2>
          {monthHolidays.length === 0 ? (
            <p className="text-xs theme-muted">
              No festivals or custom exams recorded in {activeMonthObj.name} {viewYear}.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {monthHolidays.map((ev) => (
                <li
                  key={ev.id}
                  className="flex items-center justify-between gap-2 text-xs theme-inset border rounded-lg px-3 py-2"
                >
                  <button
                    type="button"
                    onClick={() => onSelectDateAndOpen(ev.date)}
                    className="flex items-center gap-2 text-left min-w-0 flex-1 hover:text-accent"
                  >
                    <span className="font-mono text-[11px] theme-muted shrink-0">
                      {ev.date}
                    </span>
                    <span className="font-semibold theme-text truncate">
                      {ev.kind === 'exam' ? '📝 ' : '🪔 '}
                      {ev.title}
                    </span>
                  </button>
                  {ev.isCustom && (
                    <button
                      type="button"
                      aria-label={`Delete ${ev.title}`}
                      onClick={() => void handleDeleteCustomEvent(ev.id)}
                      className="theme-muted hover:text-rose-500 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="theme-surface border rounded-xl p-4 space-y-2.5">
          <h2 className="text-sm font-bold theme-text">
            Upcoming Indian Festivals &amp; Saved Exams
          </h2>
          <ul className="space-y-1.5">
            {upcomingHolidays.map((ev) => (
              <li
                key={`next_${ev.id}`}
                className="flex items-center justify-between gap-2 text-xs theme-inset border rounded-lg px-3 py-2"
              >
                <button
                  type="button"
                  onClick={() => onSelectDateAndOpen(ev.date)}
                  className="flex items-center gap-2 text-left min-w-0 flex-1 hover:text-accent"
                >
                  <span className="font-mono text-[11px] theme-muted shrink-0">
                    {ev.date}
                  </span>
                  <span className="font-semibold theme-text truncate">
                    {ev.kind === 'exam' ? '📝 ' : '🪔 '}
                    {ev.title}
                  </span>
                </button>
                {ev.isCustom && (
                  <button
                    type="button"
                    aria-label={`Delete ${ev.title}`}
                    onClick={() => void handleDeleteCustomEvent(ev.id)}
                    className="theme-muted hover:text-rose-500 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
