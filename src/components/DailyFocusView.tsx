import React, { useMemo, useState } from 'react';
import { Check, Play, Pause, RotateCcw, Plus, Clock } from 'lucide-react';
import {
  DAYS_OF_WEEK,
  StudySession,
  Subject,
  formatDuration,
  formatMinutesToTime,
  getColorTheme,
  getTodayMondayIndex,
  getWeekDates,
} from '../types/timetable';

interface DailyFocusViewProps {
  subjects: Subject[];
  sessions: StudySession[];
  onQuickCreate: (dayOfWeek: number, startMinutes: number) => void;
  onEditSession: (session: StudySession) => void;
  onToggleComplete: (session: StudySession) => void;
  onSaveNotes: (session: StudySession, notes: string) => Promise<void>;
  timerSecondsLeft: number;
  timerRunning: boolean;
  timerPresetMinutes: number;
  activeTimerSessionId: string;
  onSelectTimerSession: (sessionId: string) => void;
  onToggleTimer: () => void;
  onResetTimer: (minutes: number) => void;
  onLogFocusNow: () => void;
  elapsedMinutesToLog: number;
}

export const DailyFocusView: React.FC<DailyFocusViewProps> = ({
  subjects,
  sessions,
  onQuickCreate,
  onEditSession,
  onToggleComplete,
  onSaveNotes,
  timerSecondsLeft,
  timerRunning,
  timerPresetMinutes,
  activeTimerSessionId,
  onSelectTimerSession,
  onToggleTimer,
  onResetTimer,
  onLogFocusNow,
  elapsedMinutesToLog,
}) => {
  const [selectedDay, setSelectedDay] = useState<number>(getTodayMondayIndex());
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [savingNoteId, setSavingNoteId] = useState<string | null>(null);

  const weekDates = useMemo(() => getWeekDates(), []);
  const subjectMap = useMemo(
    () => new Map(subjects.map((sub) => [sub.id, sub])),
    [subjects],
  );

  const daySessions = useMemo(
    () =>
      sessions
        .filter((s) => s.dayOfWeek === selectedDay)
        .sort((a, b) => a.startMinutes - b.startMinutes),
    [sessions, selectedDay],
  );

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeTimerSessionId) ?? daySessions[0] ?? null,
    [sessions, activeTimerSessionId, daySessions],
  );

  const mm = String(Math.floor(timerSecondsLeft / 60)).padStart(2, '0');
  const ss = String(timerSecondsLeft % 60).padStart(2, '0');
  const totalSec = Math.max(1, timerPresetMinutes * 60);
  const progressRatio = Math.max(0, Math.min(1, 1 - timerSecondsLeft / totalSec));
  const ringRadius = 64;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressRatio);

  const totalDayMinutes = daySessions.reduce((acc, s) => acc + s.durationMinutes, 0);
  const completedDayCount = daySessions.filter((s) => s.completed).length;

  const handleNoteSave = async (session: StudySession) => {
    const nextNotes = draftNotes[session.id] ?? session.notes;
    if (nextNotes === session.notes) return;
    setSavingNoteId(session.id);
    try {
      await onSaveNotes(session, nextNotes);
    } finally {
      setSavingNoteId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Day Selector Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex items-center p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg overflow-x-auto max-w-full">
          {DAYS_OF_WEEK.map((day) => (
            <button
              key={day.index}
              type="button"
              onClick={() => setSelectedDay(day.index)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                selectedDay === day.index
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {day.short} · {weekDates[day.index]}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
          <span>{formatDuration(totalDayMinutes)} scheduled</span>
          <span aria-hidden="true">·</span>
          <span>
            {completedDayCount} / {daySessions.length} completed
          </span>
        </div>
      </div>

      {/* 2-Column Split: Agenda Left + Focus Studio Right */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Daily Agenda */}
        <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                {DAYS_OF_WEEK[selectedDay].full} Agenda
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {weekDates[selectedDay]}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onQuickCreate(selectedDay, 540)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-lg hover:bg-slate-800 dark:hover:bg-white transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Block</span>
            </button>
          </div>

          {daySessions.length === 0 ? (
            <div className="p-10 text-center space-y-3 flex-1 flex flex-col items-center justify-center">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                No study sessions planned for {DAYS_OF_WEEK[selectedDay].full}.
              </p>
              <button
                type="button"
                onClick={() => onQuickCreate(selectedDay, 540)}
                className="px-4 py-2 text-xs font-medium btn-accent rounded-lg transition-colors"
              >
                Schedule First Session
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {daySessions.map((session) => {
                const sub = subjectMap.get(session.subjectId);
                const theme = getColorTheme(sub?.color);
                const isTimerTarget = activeTimerSessionId === session.id;
                return (
                  <div
                    key={session.id}
                    className={`p-5 transition-colors ${
                      isTimerTarget
                        ? 'bg-accent-soft'
                        : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-200">
                            {formatMinutesToTime(session.startMinutes)} –{' '}
                            {formatMinutesToTime(
                              session.startMinutes + session.durationMinutes,
                            )}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className={`w-2 h-2 rounded-xs ${theme.swatch}`}
                              aria-hidden="true"
                            />
                            <span>{sub?.code || sub?.name || 'Course'}</span>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{session.sessionType}</span>
                          {session.location && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{session.location}</span>
                            </>
                          )}
                        </div>

                        <h3
                          className={`text-sm font-semibold ${
                            session.completed
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-900 dark:text-slate-50'
                          }`}
                        >
                          {session.title}
                        </h3>

                        {session.notes && (
                          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                            {session.notes}
                          </p>
                        )}

                        <div className="pt-1 flex flex-wrap items-center gap-3 text-xs">
                          <button
                            type="button"
                            onClick={() => onSelectTimerSession(session.id)}
                            className={`font-medium transition-colors ${
                              isTimerTarget
                                ? 'text-accent'
                                : 'text-slate-600 dark:text-slate-300 hover:text-accent'
                            }`}
                          >
                            {isTimerTarget ? 'Active in Timer' : 'Focus on this block'}
                          </button>
                          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                            ·
                          </span>
                          <button
                            type="button"
                            onClick={() => onEditSession(session)}
                            className="text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-medium"
                          >
                            Edit block
                          </button>
                          {session.focusMinutesLogged > 0 && (
                            <>
                              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                                ·
                              </span>
                              <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                                {session.focusMinutesLogged}m focused
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        aria-label={
                          session.completed
                            ? `Mark ${session.title} incomplete`
                            : `Mark ${session.title} completed`
                        }
                        onClick={() => onToggleComplete(session)}
                        className={`w-9 h-9 rounded-lg border shrink-0 flex items-center justify-center transition-colors ${
                          session.completed
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-400 hover:border-slate-500 hover:text-slate-700 dark:hover:text-slate-200'
                        }`}
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Deep Focus Studio with SVG Circular Countdown Ring */}
        <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between space-y-6">
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                  Deep Focus Studio
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Link a study block and log focused study minutes
                </p>
              </div>
              <Clock className="w-4 h-4 text-slate-400 shrink-0" />
            </div>

            <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {[
                { label: '25m Focus', mins: 25 },
                { label: '50m Deep', mins: 50 },
                { label: '5m Break', mins: 5 },
              ].map((preset) => (
                <button
                  key={preset.mins}
                  type="button"
                  onClick={() => onResetTimer(preset.mins)}
                  className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    timerPresetMinutes === preset.mins
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl p-6 text-center space-y-4">
              <div className="relative inline-flex items-center justify-center">
                <svg
                  width="156"
                  height="156"
                  viewBox="0 0 156 156"
                  className="-rotate-90"
                  aria-hidden="true"
                >
                  <circle
                    cx="78"
                    cy="78"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="6"
                    className="text-slate-200 dark:text-slate-700"
                  />
                  <circle
                    cx="78"
                    cy="78"
                    r={ringRadius}
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className="transition-[stroke-dashoffset] duration-300"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
                    {mm}:{ss}
                  </span>
                </div>
              </div>

              <div className="space-y-1">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Active Study Block
                </p>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {activeSession ? activeSession.title : 'General Independent Study'}
                </p>
              </div>

              <div className="flex items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onToggleTimer}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium btn-accent rounded-lg transition-colors"
                >
                  {timerRunning ? (
                    <>
                      <Pause className="w-4 h-4" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" />
                      <span>Start Focus</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onResetTimer(timerPresetMinutes)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Reset</span>
                </button>
              </div>

              {activeSession && elapsedMinutesToLog >= 1 && (
                <button
                  type="button"
                  onClick={onLogFocusNow}
                  className="w-full py-2 text-xs font-medium bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors"
                >
                  Save {elapsedMinutesToLog} Focus Minutes to Session
                </button>
              )}
            </div>
          </div>

          {activeSession && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="focus-session-notes"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Session Notes
                </label>
                <span className="text-xs text-slate-400 dark:text-slate-500">
                  {savingNoteId === activeSession.id ? 'Saving...' : 'Saves on blur'}
                </span>
              </div>
              <textarea
                id="focus-session-notes"
                rows={4}
                maxLength={400}
                value={draftNotes[activeSession.id] ?? activeSession.notes}
                onChange={(e) =>
                  setDraftNotes((prev) => ({
                    ...prev,
                    [activeSession.id]: e.target.value,
                  }))
                }
                onBlur={() => void handleNoteSave(activeSession)}
                placeholder="Write key formulas, chapter pages, or study goals for this block..."
                className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-3 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 resize-none"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
