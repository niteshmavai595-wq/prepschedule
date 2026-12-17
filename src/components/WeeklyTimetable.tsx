import React, { useMemo, useState } from 'react';
import { Check, Download, Search, Plus, ArrowRight } from 'lucide-react';
import {
  DAYS_OF_WEEK,
  SESSION_TYPES,
  SessionType,
  StudySession,
  StudyTask,
  Subject,
  formatDuration,
  formatMinutesToTime,
  getColorTheme,
  getTodayMondayIndex,
  getWeekDates,
} from '../types/timetable';

const EDITORIAL_BANNER_SRC = `${import.meta.env.BASE_URL}src/assets/images/study_desk_editorial_1797433252450.jpg`;

interface WeeklyTimetableProps {
  subjects: Subject[];
  sessions: StudySession[];
  tasks: StudyTask[];
  selectedSubjectFilter: string;
  onQuickCreate: (dayOfWeek: number, startMinutes: number) => void;
  onEditSession: (session: StudySession) => void;
  onToggleComplete: (session: StudySession) => void;
  onGoToDailyFocus: () => void;
  isSignedIn: boolean;
  isLoadingData: boolean;
  onSeedSampleData: () => void;
  isSeeding: boolean;
}

const GRID_START_HOUR = 6;
const GRID_END_HOUR = 22;
const HOUR_HEIGHT_PX = 52;
const TOTAL_GRID_HEIGHT = (GRID_END_HOUR - GRID_START_HOUR) * HOUR_HEIGHT_PX;

interface PositionedSession {
  session: StudySession;
  colIndex: number;
  totalCols: number;
}

function layoutDaySessions(daySessions: StudySession[]): PositionedSession[] {
  const sorted = [...daySessions].sort(
    (a, b) => a.startMinutes - b.startMinutes || b.durationMinutes - a.durationMinutes,
  );
  const placed: PositionedSession[] = [];
  let cluster: PositionedSession[] = [];
  let clusterEnd = -1;

  const flushCluster = () => {
    if (cluster.length === 0) return;
    const maxCol = Math.max(...cluster.map((c) => c.colIndex)) + 1;
    for (const item of cluster) {
      placed.push({ ...item, totalCols: maxCol });
    }
    cluster = [];
    clusterEnd = -1;
  };

  const colEnds: number[] = [];

  for (const s of sorted) {
    const sEnd = s.startMinutes + s.durationMinutes;
    if (cluster.length > 0 && s.startMinutes >= clusterEnd) {
      flushCluster();
      colEnds.length = 0;
    }

    let chosenCol = colEnds.findIndex((end) => end <= s.startMinutes);
    if (chosenCol === -1) {
      chosenCol = colEnds.length;
      colEnds.push(sEnd);
    } else {
      colEnds[chosenCol] = sEnd;
    }

    cluster.push({ session: s, colIndex: chosenCol, totalCols: 1 });
    clusterEnd = Math.max(clusterEnd, sEnd);
  }

  flushCluster();
  return placed;
}

export const WeeklyTimetable: React.FC<WeeklyTimetableProps> = ({
  subjects,
  sessions,
  tasks,
  selectedSubjectFilter,
  onQuickCreate,
  onEditSession,
  onToggleComplete,
  onGoToDailyFocus,
  isSignedIn,
  isLoadingData,
  onSeedSampleData,
  isSeeding,
}) => {
  const [showWeekend, setShowWeekend] = useState(true);
  const [typeFilter, setTypeFilter] = useState<'All' | SessionType>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileDayIndex, setMobileDayIndex] = useState<number>(getTodayMondayIndex());
  const [bannerImgFailed, setBannerImgFailed] = useState(false);

  const todayIndex = getTodayMondayIndex();
  const weekDates = useMemo(() => getWeekDates(), []);
  const subjectMap = useMemo(
    () => new Map(subjects.map((sub) => [sub.id, sub])),
    [subjects],
  );

  const visibleDays = showWeekend ? DAYS_OF_WEEK : DAYS_OF_WEEK.slice(0, 5);

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sessions.filter((s) => {
      if (selectedSubjectFilter !== 'all' && s.subjectId !== selectedSubjectFilter) {
        return false;
      }
      if (typeFilter !== 'All' && s.sessionType !== typeFilter) {
        return false;
      }
      if (q) {
        const sub = subjectMap.get(s.subjectId);
        const matches =
          s.title.toLowerCase().includes(q) ||
          s.location.toLowerCase().includes(q) ||
          (sub?.name.toLowerCase().includes(q) ?? false) ||
          (sub?.code.toLowerCase().includes(q) ?? false);
        if (!matches) return false;
      }
      return true;
    });
  }, [sessions, selectedSubjectFilter, typeFilter, searchQuery, subjectMap]);

  const totalScheduledMinutes = useMemo(
    () => filteredSessions.reduce((sum, s) => sum + s.durationMinutes, 0),
    [filteredSessions],
  );
  const completedCount = useMemo(
    () => filteredSessions.filter((s) => s.completed).length,
    [filteredSessions],
  );
  const pendingTasksCount = useMemo(
    () => tasks.filter((t) => !t.completed).length,
    [tasks],
  );

  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const showNowLine =
    currentMinutes >= GRID_START_HOUR * 60 && currentMinutes <= GRID_END_HOUR * 60;
  const nowLineTop =
    ((currentMinutes - GRID_START_HOUR * 60) / 60) * HOUR_HEIGHT_PX;

  const nextUpcomingSession = useMemo(() => {
    const incomplete = [...sessions]
      .filter((s) => !s.completed)
      .sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startMinutes - b.startMinutes);
    const upcomingTodayOrLater = incomplete.find(
      (s) =>
        s.dayOfWeek > todayIndex ||
        (s.dayOfWeek === todayIndex && s.startMinutes + s.durationMinutes >= currentMinutes),
    );
    return upcomingTodayOrLater ?? incomplete[0] ?? null;
  }, [sessions, todayIndex, currentMinutes]);

  const handleExportCsv = () => {
    const header = ['Day', 'Start', 'End', 'Subject', 'Code', 'Title', 'Type', 'Location', 'Completed'];
    const rows = [...filteredSessions]
      .sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startMinutes - b.startMinutes)
      .map((s) => {
        const sub = subjectMap.get(s.subjectId);
        return [
          DAYS_OF_WEEK[s.dayOfWeek]?.full ?? '',
          formatMinutesToTime(s.startMinutes),
          formatMinutesToTime(s.startMinutes + s.durationMinutes),
          sub?.name ?? '',
          sub?.code ?? '',
          s.title,
          s.sessionType,
          s.location,
          s.completed ? 'Yes' : 'No',
        ]
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(',');
      });
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'study-timetable.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (isLoadingData) {
    return (
      <div className="space-y-6">
        <div className="h-36 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse" />
        <div className="h-[520px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse" />
      </div>
    );
  }

  const nextSubject = nextUpcomingSession
    ? subjectMap.get(nextUpcomingSession.subjectId)
    : undefined;
  const completionPct =
    filteredSessions.length > 0
      ? Math.round((completedCount / filteredSessions.length) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Editorial Study Spotlight + Next Up Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 min-h-[168px] bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 flex flex-col justify-end">
          {!bannerImgFailed && (
            <img
              src={EDITORIAL_BANNER_SRC}
              alt="Sunlit library study desk with open notebook and brass lamp"
              referrerPolicy="no-referrer"
              onError={() => setBannerImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover"
            />
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/15"
          />
          <div className="relative z-10 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-slate-300">
                {weekDates[0]} – {weekDates[6]} · Weekly Study Rhythm
              </p>
              <h1 className="text-xl sm:text-2xl font-semibold text-white tracking-tight">
                Structured Academic Timetable
              </h1>
            </div>
            <button
              type="button"
              onClick={onGoToDailyFocus}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white/95 text-slate-900 rounded-lg hover:bg-white transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              <span>Open Focus Studio</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Up Next in Schedule
              </p>
              {nextUpcomingSession ? (
                <>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50 truncate">
                    {nextUpcomingSession.title}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                    {DAYS_OF_WEEK[nextUpcomingSession.dayOfWeek]?.full} ·{' '}
                    <span className="font-mono tabular-nums">
                      {formatMinutesToTime(nextUpcomingSession.startMinutes)}–
                      {formatMinutesToTime(
                        nextUpcomingSession.startMinutes +
                          nextUpcomingSession.durationMinutes,
                      )}
                    </span>
                    {nextSubject?.code ? ` · ${nextSubject.code}` : ''}
                  </p>
                </>
              ) : (
                <>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                    {sessions.length === 0
                      ? 'No study blocks yet'
                      : 'All weekly blocks completed'}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {sessions.length === 0
                      ? 'Click any hour slot below to schedule your first session.'
                      : 'Great consistency this week. Add extra revision blocks anytime.'}
                  </p>
                </>
              )}
            </div>
            {nextUpcomingSession && (
              <button
                type="button"
                onClick={() => onEditSession(nextUpcomingSession)}
                className="px-3 py-1.5 text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
              >
                Inspect
              </button>
            )}
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600 dark:text-slate-400">
                Weekly Completion
              </span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {completionPct}% ({completedCount}/{filteredSessions.length})
              </span>
            </div>
            <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-accent-solid rounded-full transition-all duration-200"
                style={{ width: `${completionPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Empty signed-in onboarding banner */}
      {isSignedIn && subjects.length === 0 && sessions.length === 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Your timetable is ready for your courses
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Add your own study blocks by clicking any hour slot below, or load a sample 3-course week to customize.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              disabled={isSeeding}
              onClick={onSeedSampleData}
              className="px-4 py-2 text-sm font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-lg hover:bg-slate-800 dark:hover:bg-white disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {isSeeding ? 'Loading Sample...' : 'Load Sample Semester'}
            </button>
          </div>
        </div>
      )}

      {/* 4-Column Weekly Summary Strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-4 sm:p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Scheduled Weekly
          </p>
          <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
            {(totalScheduledMinutes / 60).toFixed(1)} hrs
          </p>
        </div>
        <div className="p-4 sm:p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Completed Blocks
          </p>
          <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
            {completedCount} / {filteredSessions.length}
          </p>
        </div>
        <div className="p-4 sm:p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active Subjects
          </p>
          <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
            {subjects.length}
          </p>
        </div>
        <div className="p-4 sm:p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Pending Deadlines
          </p>
          <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
            {pendingTasksCount}
          </p>
        </div>
      </div>

      {/* Workspace Filter & Action Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setShowWeekend(false)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                !showWeekend
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Mon–Fri
            </button>
            <button
              type="button"
              onClick={() => setShowWeekend(true)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                showWeekend
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Mon–Sun
            </button>
          </div>

          <div className="inline-flex flex-wrap items-center p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg">
            {(['All', ...SESSION_TYPES] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  typeFilter === t
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter course or room..."
              aria-label="Filter timetable sessions"
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            />
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Desktop Weekly Grid */}
      <div className="hidden md:block bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div
          className="grid border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900"
          style={{
            gridTemplateColumns: `68px repeat(${visibleDays.length}, minmax(0, 1fr))`,
          }}
        >
          <div className="py-3 px-2 text-right text-xs font-mono text-slate-400 dark:text-slate-500 border-r border-slate-200 dark:border-slate-800">
            Time
          </div>
          {visibleDays.map((day) => {
            const isToday = day.index === todayIndex;
            return (
              <div
                key={day.index}
                className={`py-3 px-3 border-r last:border-r-0 border-slate-200 dark:border-slate-800 flex items-baseline justify-between gap-2 ${
                  isToday ? 'bg-accent-soft' : ''
                }`}
              >
                <span
                  className={`text-xs font-semibold ${
                    isToday
                      ? 'text-accent'
                      : 'text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {day.short}
                </span>
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {weekDates[day.index]}
                </span>
              </div>
            );
          })}
        </div>

        <div
          className="grid relative"
          style={{
            gridTemplateColumns: `68px repeat(${visibleDays.length}, minmax(0, 1fr))`,
            height: `${TOTAL_GRID_HEIGHT}px`,
          }}
        >
          {/* Left Time Ruler */}
          <div className="border-r border-slate-200 dark:border-slate-800 relative select-none bg-slate-50/30 dark:bg-slate-950/30">
            {Array.from(
              { length: GRID_END_HOUR - GRID_START_HOUR },
              (_, i) => GRID_START_HOUR + i,
            ).map((hour) => (
              <div
                key={hour}
                className="absolute right-0 left-0 pr-2.5 text-right font-mono text-[11px] tabular-nums text-slate-400 dark:text-slate-500 -translate-y-2"
                style={{
                  top: `${(hour - GRID_START_HOUR) * HOUR_HEIGHT_PX}px`,
                }}
              >
                {hour > GRID_START_HOUR ? `${String(hour).padStart(2, '0')}:00` : ''}
              </div>
            ))}
          </div>

          {/* Day Columns */}
          {visibleDays.map((day) => {
            const isToday = day.index === todayIndex;
            const daySessions = filteredSessions.filter(
              (s) => s.dayOfWeek === day.index,
            );
            const positioned = layoutDaySessions(daySessions);

            return (
              <div
                key={day.index}
                className={`relative border-r last:border-r-0 border-slate-200 dark:border-slate-800 ${
                  isToday ? 'bg-slate-50/40 dark:bg-slate-800/20' : ''
                }`}
              >
                {Array.from(
                  { length: GRID_END_HOUR - GRID_START_HOUR },
                  (_, i) => GRID_START_HOUR + i,
                ).map((hour) => (
                  <button
                    key={hour}
                    type="button"
                    aria-label={`Add study session on ${day.full} at ${String(hour).padStart(2, '0')}:00`}
                    onClick={() => onQuickCreate(day.index, hour * 60)}
                    className="group w-full border-b border-slate-100 dark:border-slate-800/70 hover:bg-slate-50/90 dark:hover:bg-slate-800/50 transition-colors flex items-center justify-center focus-visible:outline-none focus-visible:bg-blue-50 dark:focus-visible:bg-slate-800"
                    style={{ height: `${HOUR_HEIGHT_PX}px` }}
                  >
                    <Plus className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 opacity-0 group-hover:opacity-100 transition-opacity" />
                  </button>
                ))}

                {isToday && showNowLine && (
                  <div
                    aria-hidden="true"
                    className="absolute left-0 right-0 z-20 pointer-events-none flex items-center"
                    style={{ top: `${nowLineTop}px` }}
                  >
                    <div className="w-2 h-2 rounded-full bg-accent-solid -ml-1" />
                    <div className="flex-1 h-px bg-accent-solid" />
                  </div>
                )}

                {positioned.map(({ session, colIndex, totalCols }) => {
                  const sub = subjectMap.get(session.subjectId);
                  const theme = getColorTheme(sub?.color);
                  const clampedStart = Math.max(
                    GRID_START_HOUR * 60,
                    session.startMinutes,
                  );
                  const topPx =
                    ((clampedStart - GRID_START_HOUR * 60) / 60) * HOUR_HEIGHT_PX + 2;
                  const heightPx = Math.max(
                    32,
                    (session.durationMinutes / 60) * HOUR_HEIGHT_PX - 4,
                  );
                  const widthPct = 100 / totalCols;
                  const leftPct = colIndex * widthPct;
                  const compact = heightPx < 54;

                  return (
                    <div
                      key={session.id}
                      style={{
                        top: `${topPx}px`,
                        height: `${heightPx}px`,
                        left: `calc(${leftPct}% + 3px)`,
                        width: `calc(${widthPct}% - 6px)`,
                      }}
                      className={`absolute z-10 rounded-lg border transition-all duration-150 cursor-pointer flex flex-col justify-between overflow-hidden hover:shadow-sm ${
                        theme.surface
                      } ${theme.border} ${
                        session.completed ? 'opacity-65' : ''
                      }`}
                      onClick={() => onEditSession(session)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onEditSession(session);
                        }
                      }}
                    >
                      <div className={`h-1 w-full shrink-0 ${theme.bar}`} />
                      <div className="p-2 pt-1.5 flex-1 flex flex-col justify-between min-h-0">
                        <div className="flex items-start justify-between gap-1.5 min-w-0">
                          <div className="min-w-0">
                            {!compact && (
                              <p className={`text-[11px] font-medium truncate ${theme.muted}`}>
                                {[sub?.code || sub?.name, session.sessionType]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                            )}
                            <p
                              className={`text-xs font-semibold leading-snug truncate ${
                                theme.text
                              } ${session.completed ? 'line-through' : ''}`}
                            >
                              {session.title}
                            </p>
                          </div>

                          <button
                            type="button"
                            aria-label={
                              session.completed
                                ? `Mark ${session.title} incomplete`
                                : `Mark ${session.title} completed`
                            }
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleComplete(session);
                            }}
                            className={`w-5 h-5 rounded border shrink-0 flex items-center justify-center transition-colors ${
                              session.completed
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : 'bg-white/85 dark:bg-slate-900/80 border-slate-300 dark:border-slate-600 text-transparent hover:border-slate-500'
                            }`}
                          >
                            <Check className="w-3 h-3" />
                          </button>
                        </div>

                        {!compact && (
                          <div className={`font-mono text-[11px] tabular-nums truncate ${theme.muted}`}>
                            {formatMinutesToTime(session.startMinutes)}–
                            {formatMinutesToTime(
                              session.startMinutes + session.durationMinutes,
                            )}
                            {session.location ? ` · ${session.location}` : ''}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {/* Mobile Day Agenda Fallback */}
      <div className="md:hidden space-y-4">
        <div className="flex items-center gap-1 overflow-x-auto pb-1">
          {DAYS_OF_WEEK.map((day) => (
            <button
              key={day.index}
              type="button"
              onClick={() => setMobileDayIndex(day.index)}
              className={`px-3 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                mobileDayIndex === day.index
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {day.short} · {weekDates[day.index]}
            </button>
          ))}
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800">
          {filteredSessions
            .filter((s) => s.dayOfWeek === mobileDayIndex)
            .sort((a, b) => a.startMinutes - b.startMinutes)
            .map((session) => {
              const sub = subjectMap.get(session.subjectId);
              const theme = getColorTheme(sub?.color);
              return (
                <div
                  key={session.id}
                  onClick={() => onEditSession(session)}
                  className="p-4 flex items-start justify-between gap-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60"
                >
                  <div className="space-y-1 min-w-0">
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {formatMinutesToTime(session.startMinutes)} –{' '}
                      {formatMinutesToTime(session.startMinutes + session.durationMinutes)}{' '}
                      · {formatDuration(session.durationMinutes)}
                    </p>
                    <p
                      className={`text-sm font-semibold text-slate-900 dark:text-slate-100 ${
                        session.completed ? 'line-through text-slate-500 dark:text-slate-500' : ''
                      }`}
                    >
                      {session.title}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {[sub?.code || sub?.name, session.sessionType, session.location]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Toggle completed"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleComplete(session);
                    }}
                    className={`w-8 h-8 rounded-lg border shrink-0 flex items-center justify-center ${
                      session.completed
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : `bg-white dark:bg-slate-800 ${theme.border} text-slate-400`
                    }`}
                  >
                    <Check className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          {filteredSessions.filter((s) => s.dayOfWeek === mobileDayIndex).length === 0 && (
            <div className="p-6 text-center space-y-3">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No study sessions scheduled for {DAYS_OF_WEEK[mobileDayIndex].full}.
              </p>
              <button
                type="button"
                onClick={() => onQuickCreate(mobileDayIndex, 540)}
                className="px-4 py-2 text-xs font-medium btn-accent rounded-lg"
              >
                Add Session for {DAYS_OF_WEEK[mobileDayIndex].short}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
