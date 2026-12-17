import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  CustomCalendarEvent,
  DailyLog,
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
  formatDateHuman,
  getHolidaysForDate,
  getHolidaysInMonth,
  getMonthCalendarGrid,
  getTodayClampedIso,
  getUpcomingHolidays,
  getWeekdayFull,
  isSundayIso,
} from '../utils/calendar2026_2027';

interface MonthlyCalendarModalProps {
  selectedDate: string;
  dailyLogs: Record<string, DailyLog>;
  mockTests: Record<string, MockTestLog>;
  customEvents: CustomCalendarEvent[];
  onSaveCustomEvents: (events: CustomCalendarEvent[]) => Promise<void>;
  onSelectDateAndJump: (iso: string) => void;
  onClose: () => void;
}

export const MonthlyCalendarModal: React.FC<MonthlyCalendarModalProps> = ({
  selectedDate,
  dailyLogs,
  mockTests,
  customEvents,
  onSaveCustomEvents,
  onSelectDateAndJump,
  onClose,
}) => {
  const todayIso = getTodayClampedIso();
  const initialYear = Math.max(
    MIN_YEAR,
    Math.min(MAX_YEAR, Number(selectedDate.slice(0, 4)) || new Date().getFullYear()),
  );
  const initialMonth = Math.max(1, Math.min(12, Number(selectedDate.slice(5, 7)) || 1));

  const [viewYear, setViewYear] = useState(initialYear);
  const [viewMonth, setViewMonth] = useState(initialMonth);
  const [focusedDate, setFocusedDate] = useState(selectedDate);

  // Add Custom Exam / Holiday inline form
  const [showAddForm, setShowAddForm] = useState(false);
  const [eventDate, setEventDate] = useState(selectedDate);
  const [eventTitle, setEventTitle] = useState('');
  const [eventType, setEventType] = useState<'exam' | 'holiday'>('exam');
  const [savingEvent, setSavingEvent] = useState(false);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose]);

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

  const focusedHolidays = useMemo(
    () => getHolidaysForDate(focusedDate, customEvents),
    [focusedDate, customEvents],
  );

  const focusedLog = dailyLogs[focusedDate];
  const focusedMock = mockTests[focusedDate];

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
    const nowIso = getTodayClampedIso();
    setViewYear(Number(nowIso.slice(0, 4)));
    setViewMonth(Number(nowIso.slice(5, 7)));
    setFocusedDate(nowIso);
    setEventDate(nowIso);
  };

  const handleAddCustomEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = sanitizePlainText(eventTitle, 100);
    if (!cleanTitle || !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) return;
    if (eventDate < MIN_DATE_ISO || eventDate > MAX_DATE_ISO) return;
    setSavingEvent(true);
    try {
      const next: CustomCalendarEvent[] = [
        ...customEvents.filter((ev) => ev.id !== `evt_${eventDate}_${cleanTitle}`),
        {
          id: `evt_${Date.now()}`,
          date: eventDate,
          title: cleanTitle,
          type: eventType,
        },
      ].slice(0, 100);
      await onSaveCustomEvents(next);
      setEventTitle('');
      setShowAddForm(false);
      setFocusedDate(eventDate);
      setViewYear(Number(eventDate.slice(0, 4)));
      setViewMonth(Number(eventDate.slice(5, 7)));
    } finally {
      setSavingEvent(false);
    }
  };

  const handleDeleteCustomEvent = async (id: string) => {
    await onSaveCustomEvents(customEvents.filter((ev) => ev.id !== id));
  };

  const activeMonthLabel =
    MONTH_LABELS.find((m) => m.month === viewMonth)?.name ?? 'Month';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="lifetime-calendar-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="theme-surface border rounded-2xl w-full max-w-5xl max-h-[92vh] overflow-y-auto shadow-2xl"
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b theme-border flex flex-wrap items-center justify-between gap-3 sticky top-0 theme-surface z-10">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-accent-soft text-accent flex items-center justify-center shrink-0">
              <CalendarIcon className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2
                id="lifetime-calendar-modal-title"
                className="text-base sm:text-lg font-bold theme-text truncate"
              >
                Indian Study &amp; Exam Calendar ({MIN_YEAR}–{MAX_YEAR})
              </h2>
              <p className="text-[11px] theme-muted truncate">
                Today: <strong className="theme-text">{formatDateHuman(todayIso)}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleJumpToday}
              className="px-3 py-1.5 text-xs font-semibold btn-accent rounded-lg whitespace-nowrap"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold theme-inset border rounded-lg theme-text hover:border-accent whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Exam / Holiday</span>
            </button>
            <button
              type="button"
              aria-label="Close calendar"
              onClick={onClose}
              className="p-2 theme-muted hover:opacity-100 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-5">
          {/* Add Exam / Custom Holiday Form */}
          {showAddForm && (
            <form
              onSubmit={(e) => void handleAddCustomEvent(e)}
              className="theme-inset border border-accent rounded-xl p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xs sm:text-sm font-bold theme-text">
                  + Add Exam Date or Personal Holiday (2020–2085)
                </h3>
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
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
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="px-3 py-2 text-xs font-mono theme-surface border rounded-lg theme-text"
                />
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={eventTitle}
                  onChange={(e) => setEventTitle(e.target.value)}
                  placeholder="e.g. SSC CGL Tier-1 / Family Function"
                  className="sm:col-span-2 px-3 py-2 text-xs theme-surface border rounded-lg theme-text"
                />
                <div className="flex items-center gap-2">
                  <select
                    value={eventType}
                    onChange={(e) =>
                      setEventType(e.target.value === 'holiday' ? 'holiday' : 'exam')
                    }
                    className="flex-1 px-2.5 py-2 text-xs theme-surface border rounded-lg theme-text"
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
                    disabled={savingEvent || !eventTitle.trim()}
                    className="px-3.5 py-2 text-xs font-semibold btn-accent rounded-lg disabled:opacity-50 whitespace-nowrap"
                  >
                    {savingEvent ? 'Saving...' : 'Save'}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Month & Year Navigation Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous month"
                disabled={viewYear === MIN_YEAR && viewMonth === 1}
                onClick={goPrevMonth}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold theme-inset border rounded-lg theme-text disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Prev Month</span>
              </button>

              <select
                aria-label="Select month"
                value={viewMonth}
                onChange={(e) => setViewMonth(Number(e.target.value))}
                className="px-3 py-1.5 text-xs sm:text-sm font-semibold theme-inset border rounded-lg theme-text"
              >
                {MONTH_LABELS.map((m) => (
                  <option
                    key={m.month}
                    value={m.month}
                    className="text-slate-900 bg-white"
                  >
                    {m.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Select year"
                value={viewYear}
                onChange={(e) => setViewYear(Number(e.target.value))}
                className="px-3 py-1.5 text-xs sm:text-sm font-mono font-semibold theme-inset border rounded-lg theme-text"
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
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold theme-inset border rounded-lg theme-text disabled:opacity-40"
              >
                <span className="hidden sm:inline">Next Month</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] theme-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                <span>Sunday Revision</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                <span>Festival / National Holiday</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-cyan-500" />
                <span>Custom Exam</span>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Calendar Grid */}
            <div className="lg:col-span-8 border theme-border rounded-xl overflow-hidden">
              <div className="grid grid-cols-7 border-b theme-border theme-inset text-[11px] sm:text-xs font-semibold">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                  <div
                    key={d}
                    className={`py-2 px-1 text-center border-r last:border-r-0 theme-border ${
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
                        className="min-h-[68px] sm:min-h-[82px] border-r border-b theme-border opacity-35 theme-inset"
                      />
                    );
                  }

                  const isFocused = cell.iso === focusedDate;
                  const isToday = cell.iso === todayIso;
                  const dayEvents = getHolidaysForDate(cell.iso, customEvents);
                  const log = dailyLogs[cell.iso];
                  const mock = mockTests[cell.iso];

                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      onClick={() => {
                        setFocusedDate(cell.iso);
                        setEventDate(cell.iso);
                      }}
                      className={`min-h-[68px] sm:min-h-[82px] p-1.5 border-r border-b theme-border text-left flex flex-col justify-between transition-colors ${
                        cell.isSunday
                          ? 'bg-amber-500/10 hover:bg-amber-500/20'
                          : 'hover:bg-black/5 dark:hover:bg-white/5'
                      } ${isFocused ? 'ring-2 ring-inset ring-blue-500' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-1 w-full">
                        <span
                          className={`font-mono text-xs font-semibold tabular-nums ${
                            isToday
                              ? 'px-1.5 py-0.5 rounded bg-accent-solid'
                              : cell.isSunday
                                ? 'text-amber-600 dark:text-amber-300'
                                : 'theme-text'
                          }`}
                        >
                          {cell.dayNumber}
                        </span>
                        {mock?.enabled && (
                          <FileCheck2 className="w-3 h-3 text-accent shrink-0" />
                        )}
                      </div>

                      <div className="space-y-0.5 w-full">
                        {dayEvents.slice(0, 2).map((ev) => (
                          <span
                            key={ev.id}
                            className={`block px-1 py-0.5 rounded text-[9px] sm:text-[10px] font-semibold truncate ${
                              ev.kind === 'exam'
                                ? 'bg-cyan-500/20 text-cyan-700 dark:text-cyan-300'
                                : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                            }`}
                          >
                            {ev.title}
                          </span>
                        ))}
                        {dayEvents.length > 2 && (
                          <span className="block text-[9px] theme-muted font-medium">
                            +{dayEvents.length - 2} more
                          </span>
                        )}
                        {log && log.completedCount > 0 && (
                          <div className="h-1 bg-black/10 dark:bg-white/15 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-emerald-500 rounded-full"
                              style={{ width: `${log.scorePercent}%` }}
                            />
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Date Details + Holidays Panel */}
            <div className="lg:col-span-4 space-y-4">
              {/* Focused Date Summary */}
              <div className="theme-inset border rounded-xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
                      {getWeekdayFull(focusedDate)}
                    </p>
                    <h3 className="text-sm sm:text-base font-bold theme-text mt-0.5">
                      {formatDateHuman(focusedDate)}
                    </h3>
                  </div>
                  {isSundayIso(focusedDate) && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 text-[10px] font-semibold text-amber-700 dark:text-amber-300 shrink-0">
                      <Sparkles className="w-3 h-3" />
                      <span>Revision</span>
                    </span>
                  )}
                </div>

                {focusedHolidays.length > 0 ? (
                  <div className="space-y-1.5">
                    {focusedHolidays.map((ev) => (
                      <div
                        key={ev.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg theme-surface border text-xs"
                      >
                        <span
                          className={`font-semibold truncate ${
                            ev.kind === 'exam'
                              ? 'text-cyan-600 dark:text-cyan-300'
                              : 'text-rose-600 dark:text-rose-300'
                          }`}
                        >
                          {ev.kind === 'exam' ? '📝 ' : '🪔 '}
                          {ev.title}
                        </span>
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
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs theme-muted">
                    No Indian festival or custom event on this date.
                  </p>
                )}

                {focusedLog && focusedLog.completedCount > 0 && (
                  <p className="text-xs theme-muted font-mono">
                    Study Progress: <strong className="theme-text">{focusedLog.scorePercent}%</strong> ({focusedLog.completedCount}/{focusedLog.totalBlocks} blocks)
                  </p>
                )}
                {focusedMock?.enabled && (
                  <p className="text-xs text-accent font-semibold">
                    Mock Test: {focusedMock.examName || 'Logged'} ({focusedMock.percentage.toFixed(1)}%)
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onSelectDateAndJump(focusedDate);
                    onClose();
                  }}
                  className="w-full py-2.5 px-3 text-xs font-semibold btn-accent rounded-lg"
                >
                  Open Schedule for This Date
                </button>
              </div>

              {/* This Month's & Upcoming Indian Festivals */}
              <div className="theme-inset border rounded-xl p-4 space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider theme-text">
                  {activeMonthLabel} {viewYear} Holidays ({monthHolidays.length})
                </h3>
                {monthHolidays.length === 0 ? (
                  <p className="text-xs theme-muted">
                    No fixed/marked holidays in {activeMonthLabel} {viewYear}.
                  </p>
                ) : (
                  <ul className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                    {monthHolidays.map((ev) => (
                      <li
                        key={ev.id}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => setFocusedDate(ev.date)}
                          className="text-left theme-text hover:text-accent truncate flex-1"
                        >
                          <span className="font-mono text-[11px] theme-muted mr-1.5">
                            {ev.date.slice(8)}
                          </span>
                          <span className="font-medium">{ev.title}</span>
                        </button>
                        {ev.isCustom && (
                          <button
                            type="button"
                            aria-label={`Remove ${ev.title}`}
                            onClick={() => void handleDeleteCustomEvent(ev.id)}
                            className="theme-muted hover:text-rose-500 shrink-0"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                <div className="pt-2 border-t theme-border space-y-1.5">
                  <p className="text-[11px] font-semibold theme-muted uppercase tracking-wider">
                    Upcoming Indian Festivals &amp; Exams
                  </p>
                  <ul className="space-y-1 max-h-40 overflow-y-auto pr-1">
                    {upcomingHolidays.map((ev) => (
                      <li key={`up_${ev.id}`}>
                        <button
                          type="button"
                          onClick={() => {
                            setFocusedDate(ev.date);
                            setViewYear(Number(ev.date.slice(0, 4)));
                            setViewMonth(Number(ev.date.slice(5, 7)));
                          }}
                          className="w-full flex items-center justify-between gap-2 text-left text-xs py-1 px-1.5 rounded hover:bg-black/5 dark:hover:bg-white/5"
                        >
                          <span className="truncate theme-text font-medium">
                            {ev.kind === 'exam' ? '📝 ' : '🪔 '}
                            {ev.title}
                          </span>
                          <span className="font-mono text-[10px] theme-muted shrink-0">
                            {ev.date}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
