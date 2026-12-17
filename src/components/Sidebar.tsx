import React, { useRef } from 'react';
import { User } from 'firebase/auth';
import {
  CloudCheck,
  Download,
  Flame,
  LogIn,
  LogOut,
  Pause,
  Play,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { DailyLog } from '../types/timetable';
import { PWAInstallButton } from './PWAInstallButton';
import {
  evaluateSlotTimeWindow,
  formatCountdownHMS,
  formatDateHuman,
  formatShortDateLabel,
  isFutureDateIso,
  isSundayIso,
} from '../utils/calendar2026_2027';

interface SidebarProps {
  user: User | null;
  authReady: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  selectedDate: string;
  activeTimerDateIso?: string;
  activeTimerStartMinutes?: number | null;
  activeTimerEndMinutes?: number | null;
  activeBlockTitle: string | null;
  timerSecondsLeft: number;
  timerTotalSeconds: number;
  timerRunning: boolean;
  breakActive: boolean;
  breakSecondsLeft: number;
  onToggleTimer: () => void;
  onNotifyBlockedTimer?: () => void;
  onResetTimer: () => void;
  dailyLogs: Record<string, DailyLog>;
  studyStreak: number;
  onDownloadBackup: () => void;
  onRestoreBackup: (file: File) => void;
  isRestoring?: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  user,
  authReady,
  onSignIn,
  onSignOut,
  selectedDate,
  activeTimerDateIso,
  activeTimerStartMinutes = null,
  activeTimerEndMinutes = null,
  activeBlockTitle,
  timerSecondsLeft,
  timerTotalSeconds,
  timerRunning,
  breakActive,
  breakSecondsLeft,
  onToggleTimer,
  onNotifyBlockedTimer,
  onResetTimer,
  dailyLogs,
  studyStreak,
  onDownloadBackup,
  onRestoreBackup,
  isRestoring = false,
}) => {
  const restoreInputRef = useRef<HTMLInputElement>(null);
  const safeTotal = Math.max(1, timerTotalSeconds);
  const progressRatio = Math.max(0, Math.min(1, 1 - timerSecondsLeft / safeTotal));
  const ringRadius = 18;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressRatio);
  const isSunday = isSundayIso(selectedDate);
  const isViewingFutureDate = isFutureDateIso(selectedDate);
  const activeTimerWindowStatus =
    activeTimerDateIso &&
    activeTimerStartMinutes !== null &&
    activeTimerEndMinutes !== null
      ? evaluateSlotTimeWindow(
          activeTimerDateIso,
          activeTimerStartMinutes,
          activeTimerEndMinutes,
        ).status
      : activeTimerDateIso && isFutureDateIso(activeTimerDateIso)
        ? 'upcoming'
        : 'active';
  const isTimerWindowBlocked =
    !activeBlockTitle || (!timerRunning && activeTimerWindowStatus !== 'active');

  const loggedEntries = Object.values(dailyLogs);
  const totalLoggedHours =
    Math.round(
      (loggedEntries.reduce((sum, l) => sum + l.completedMinutes, 0) / 60) * 10,
    ) / 10;
  const activeDaysCount = loggedEntries.filter((l) => l.completedCount > 0).length;

  return (
    <aside className="w-full lg:w-64 xl:w-72 shrink-0 theme-surface border-b lg:border-b-0 lg:border-r flex flex-col justify-between transition-colors">
      <div className="p-4 sm:p-5 space-y-5">
        {/* Selected Date Context */}
        <div className="space-y-1.5">
          <p className="text-xs font-medium theme-muted">
            Active Schedule Date
          </p>
          <p className="text-sm font-semibold theme-text leading-snug">
            {formatDateHuman(selectedDate)}
          </p>
          {isSunday && (
            <span className="inline-block px-2 py-0.5 text-[11px] font-semibold rounded-md bg-amber-100 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700/70">
              Sunday Revision
            </span>
          )}
        </div>

        {/* Live Subject Countdown Widget */}
        <div className="pt-4 border-t theme-border space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold theme-text">
              {breakActive ? '5-Min Break' : 'Subject Countdown'}
            </span>
            <span className="text-[11px] font-mono theme-muted">
              {breakActive
                ? 'Break'
                : timerRunning
                  ? 'Running'
                  : activeBlockTitle
                    ? 'Paused'
                    : isViewingFutureDate
                      ? 'Locked'
                      : 'Ready'}
            </span>
          </div>

          <div className="theme-inset border rounded-lg p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="font-mono text-2xl font-semibold tracking-tight theme-text tabular-nums">
                {breakActive
                  ? formatCountdownHMS(breakSecondsLeft)
                  : formatCountdownHMS(timerSecondsLeft)}
              </div>
              <svg
                width="42"
                height="42"
                viewBox="0 0 44 44"
                className="-rotate-90 shrink-0"
                aria-hidden="true"
              >
                <circle
                  cx="22"
                  cy="22"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3.5"
                  className="opacity-20"
                />
                <circle
                  cx="22"
                  cy="22"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="countdown-3d-arc transition-[stroke-dashoffset] duration-300"
                />
              </svg>
            </div>

            <p className="text-xs font-medium theme-text truncate">
              {breakActive
                ? `Paused: ${activeBlockTitle || 'Session'}`
                : activeBlockTitle
                  ? activeTimerDateIso && activeTimerDateIso !== selectedDate
                    ? `${formatShortDateLabel(activeTimerDateIso)} · ${activeBlockTitle}`
                    : activeBlockTitle
                  : isViewingFutureDate
                    ? 'Locked until scheduled date'
                    : 'Click any subject card to start'}
            </p>

            {!breakActive && (
              <div className="flex items-center gap-2">
                <span
                  className="flex-1 inline-flex"
                  onClick={() => {
                    if (activeBlockTitle && isTimerWindowBlocked) {
                      onNotifyBlockedTimer?.();
                    }
                  }}
                >
                  <button
                    type="button"
                    disabled={isTimerWindowBlocked}
                    onClick={onToggleTimer}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium btn-accent rounded-md disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                  >
                  {timerRunning ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>
                        {timerSecondsLeft < timerTotalSeconds ? 'Resume' : 'Start'}
                      </span>
                    </>
                  )}
                  </button>
                </span>
                <button
                  type="button"
                  aria-label="Reset countdown timer"
                  disabled={!activeBlockTitle}
                  onClick={onResetTimer}
                  className="tactile-btn p-1.5 theme-surface border rounded-md hover:opacity-80 disabled:opacity-45 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5 theme-text" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Daily Study Streak & Progress Log */}
        <div className="pt-4 border-t theme-border space-y-2.5">
          <div className="theme-inset border rounded-lg p-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
                <Flame className="w-4 h-4" />
              </div>
              <div>
                <p className="text-[11px] theme-muted leading-tight">
                  Daily Study Streak
                </p>
                <p className="font-mono text-sm font-bold theme-text tabular-nums">
                  {studyStreak} {studyStreak === 1 ? 'day' : 'days'}
                </p>
              </div>
            </div>
            <span className="text-[10px] font-mono theme-muted">
              &ge;70%
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="theme-inset border rounded-lg p-2.5">
              <p className="text-[11px] theme-muted">Logged Hours</p>
              <p className="font-mono text-sm font-semibold theme-text tabular-nums">
                {totalLoggedHours} hrs
              </p>
            </div>
            <div className="theme-inset border rounded-lg p-2.5">
              <p className="text-[11px] theme-muted">Active Days</p>
              <p className="font-mono text-sm font-semibold theme-text tabular-nums">
                {activeDaysCount} days
              </p>
            </div>
          </div>
        </div>

        {/* Install App & JSON Backup / Restore Safeguard */}
        <div className="pt-4 border-t theme-border space-y-2">
          <PWAInstallButton variant="sidebar" />
          <input
            ref={restoreInputRef}
            type="file"
            accept=".json,application/json"
            aria-label="Restore from backup JSON file"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) {
                onRestoreBackup(file);
              }
            }}
          />
          <button
            type="button"
            onClick={onDownloadBackup}
            className="tactile-btn w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium theme-inset border rounded-lg hover:opacity-90 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-accent shrink-0" />
            <span>Export Full Backup (.json)</span>
          </button>
          <button
            type="button"
            disabled={isRestoring}
            onClick={() => restoreInputRef.current?.click()}
            className="tactile-btn w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium theme-inset border rounded-lg hover:opacity-90 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span>{isRestoring ? 'Restoring Backup...' : 'Restore from Backup (.json)'}</span>
          </button>
        </div>
      </div>

      {/* Account Footer */}
      <div className="hidden lg:block p-4 sm:p-5 border-t theme-border theme-inset">
        {!authReady ? (
          <div className="h-10 theme-surface rounded-md animate-pulse" />
        ) : user ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Account avatar'}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover border theme-border shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-accent-solid flex items-center justify-center text-xs font-semibold shrink-0">
                  {(user.displayName || user.email || 'S').slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold theme-text truncate">
                  {user.displayName || 'Student'}
                </p>
                <p className="inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                  <CloudCheck className="w-3 h-3 shrink-0" />
                  <span>Synced to Cloud</span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium theme-surface border rounded-md hover:opacity-90 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            <p className="text-xs theme-muted leading-relaxed">
              Sign in with Google to back up your daily schedules, mock scores, Study Vault, and streaks.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold btn-accent rounded-md transition-colors"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign in with Google</span>
            </button>
          </div>
        )}
        <p className="mt-3 pt-2.5 border-t theme-border text-[11px] theme-muted leading-snug">
          <span className="font-semibold theme-text">About:</span> PrepSchedule &mdash; Developed by Nitesh Mavai
        </p>
      </div>
    </aside>
  );
};
