import React from 'react';
import { User } from 'firebase/auth';
import {
  ArrowRight,
  BookOpenCheck,
  Calendar,
  ChevronRight,
  Flame,
  FolderLock,
  LogIn,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { WorkspaceTab } from '../types/timetable';
import { formatDateHuman } from '../utils/calendar2026_2027';
import { TargetExamCountdownCard } from './TargetExamCountdownCard';

interface CleanHomeScreenProps {
  user: User | null;
  selectedDate: string;
  studyStreak: number;
  completedCount: number;
  totalBlocks: number;
  dueRevisionCount: number;
  targetExamName: string;
  targetExamDate: string;
  onSaveTargetExam: (name: string, date: string) => void | Promise<void>;
  onEnterRoutine: (tab?: WorkspaceTab) => void;
  onOpenGetApp: () => void;
  onSignIn: () => void;
}

export const CleanHomeScreen: React.FC<CleanHomeScreenProps> = ({
  user,
  selectedDate,
  studyStreak,
  completedCount,
  totalBlocks,
  dueRevisionCount,
  targetExamName,
  targetExamDate,
  onSaveTargetExam,
  onEnterRoutine,
  onOpenGetApp,
  onSignIn,
}) => {
  const firstName =
    user?.displayName?.split(' ')[0] ||
    user?.email?.split('@')[0] ||
    'Aspirant';

  return (
    <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
      <div className="w-full max-w-xl mx-auto space-y-5 text-center">
        {/* Target Exam Countdown at the top of the Home Screen */}
        <TargetExamCountdownCard
          examName={targetExamName}
          examDate={targetExamDate}
          onSave={onSaveTargetExam}
          compact
        />

        {/* Subtle date & streak status line */}
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs font-medium theme-muted">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-accent" />
            <span>{formatDateHuman(selectedDate)}</span>
          </span>
          <span aria-hidden="true">&middot;</span>
          <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
            <Flame className="w-3.5 h-3.5 text-amber-500" />
            <strong className="theme-text">{studyStreak}d</strong> streak
          </span>
          {totalBlocks > 0 && (
            <>
              <span aria-hidden="true">&middot;</span>
              <span className="font-mono tabular-nums">
                <strong className="theme-text">
                  {completedCount}/{totalBlocks}
                </strong>{' '}
                slots done
              </span>
            </>
          )}
        </div>

        {/* Calm Hero Card */}
        <section className="tactile-card theme-surface border rounded-3xl p-6 sm:p-10 space-y-6 shadow-xl">
          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-widest text-accent">
              PrepSchedule &middot; Distraction-Free Study Desk
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight theme-text">
              Welcome back, {firstName}
            </h1>
            <p className="text-sm theme-muted max-w-md mx-auto leading-relaxed">
              Your timetable, batch syllabus revision cycles, Study Vault, and Google Drive backups stay tucked away until you open your workspace.
            </p>
          </div>

          {/* Primary Action: PrepSchedule */}
          <div className="space-y-3 pt-1">
            <button
              type="button"
              onClick={() => onEnterRoutine('daily')}
              className="tactile-btn w-full sm:w-auto min-w-[270px] inline-flex items-center justify-center gap-3 px-7 py-4 text-sm sm:text-base font-bold btn-accent rounded-2xl shadow-lg transition-all hover:scale-[1.01]"
            >
              <span>📋 PrepSchedule</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={onOpenGetApp}
                className="tactile-btn inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold theme-inset border rounded-xl theme-text hover:border-accent transition-colors whitespace-nowrap"
              >
                <Smartphone className="w-3.5 h-3.5 text-accent shrink-0" />
                <span>📲 Install App / APK</span>
              </button>

              {!user && (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="tactile-btn inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold theme-inset border rounded-xl theme-text hover:border-accent transition-colors whitespace-nowrap"
                >
                  <LogIn className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>Sign in with Google Sync</span>
                </button>
              )}
            </div>
          </div>

          {/* Quiet direct quick-launch row inside clean card */}
          <div className="pt-4 border-t theme-border grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
            <button
              type="button"
              onClick={() => onEnterRoutine('syllabus')}
              className="theme-inset border rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 hover:border-accent transition-colors group"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <BookOpenCheck className="w-4 h-4 text-accent shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold theme-text truncate">
                    Batch Syllabus &amp; Revision
                  </p>
                  <p className="text-[11px] theme-muted truncate">
                    {dueRevisionCount > 0
                      ? `${dueRevisionCount} due (3-7-21 rule)`
                      : 'Maths · Reasoning · English'}
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 theme-muted group-hover:translate-x-0.5 transition-transform shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onEnterRoutine('vault')}
              className="theme-inset border rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 hover:border-accent transition-colors group"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <FolderLock className="w-4 h-4 text-emerald-500 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold theme-text truncate">
                    Teacher Study Vault
                  </p>
                  <p className="text-[11px] theme-muted truncate">
                    PIN-locked PDFs &amp; notes
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 theme-muted group-hover:translate-x-0.5 transition-transform shrink-0" />
            </button>
          </div>
        </section>

        <p className="inline-flex items-center justify-center gap-1.5 text-[11px] theme-muted">
          <Sparkles className="w-3.5 h-3.5 text-accent shrink-0" />
          <span>
            Offline-first PWA · Click &ldquo;PrepSchedule&rdquo; above anytime to reveal or switch views
          </span>
        </p>
      </div>
    </main>
  );
};
