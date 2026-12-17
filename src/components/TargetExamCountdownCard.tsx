import React, { useEffect, useState } from 'react';
import { Calendar, Check, Pencil, Target, Trash2, X } from 'lucide-react';
import { sanitizeTargetExamDate, sanitizeTargetExamName } from '../types/timetable';
import {
  MAX_DATE_ISO,
  MIN_DATE_ISO,
  formatDateHuman,
  getTodayClampedIso,
} from '../utils/calendar2026_2027';

interface TargetExamCountdownCardProps {
  examName: string;
  examDate: string;
  onSave: (name: string, date: string) => void | Promise<void>;
  compact?: boolean;
}

const EXAM_PRESETS = ['SSC CGL', 'Railways RRB', 'UPSC CSE', 'Banking IBPS'];

function computeDaysRemaining(targetIso: string): number | null {
  const valid = sanitizeTargetExamDate(targetIso);
  if (!valid) return null;
  const todayIso = getTodayClampedIso();
  const [ty, tm, td] = todayIso.split('-').map(Number);
  const [ey, em, ed] = valid.split('-').map(Number);
  const todayUtc = Date.UTC(ty, (tm || 1) - 1, td || 1);
  const examUtc = Date.UTC(ey, (em || 1) - 1, ed || 1);
  return Math.round((examUtc - todayUtc) / 86_400_000);
}

export const TargetExamCountdownCard: React.FC<TargetExamCountdownCardProps> = ({
  examName,
  examDate,
  onSave,
  compact = false,
}) => {
  const [editing, setEditing] = useState(false);
  const [nameDraft, setNameDraft] = useState(examName);
  const [dateDraft, setDateDraft] = useState(examDate);

  useEffect(() => {
    setNameDraft(examName);
    setDateDraft(examDate);
  }, [examName, examDate]);

  const validDate = sanitizeTargetExamDate(examDate);
  const cleanName = sanitizeTargetExamName(examName);
  const daysRemaining = validDate ? computeDaysRemaining(validDate) : null;
  const hasTarget = Boolean(cleanName || validDate);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = sanitizeTargetExamName(nameDraft);
    const cleanedDate = sanitizeTargetExamDate(dateDraft);
    if (!cleanedName && !cleanedDate) {
      return;
    }
    void onSave(cleanedName || 'Target Exam', cleanedDate);
    setEditing(false);
  };

  const handleClear = () => {
    setNameDraft('');
    setDateDraft('');
    void onSave('', '');
    setEditing(false);
  };

  const renderCountdownReadout = () => {
    if (!validDate || daysRemaining === null) {
      return (
        <span className="text-xs font-medium theme-muted">
          Set exam date
        </span>
      );
    }
    if (daysRemaining === 0) {
      return (
        <span className="font-mono text-lg sm:text-xl font-bold text-emerald-500 tabular-nums">
          Exam Today!
        </span>
      );
    }
    if (daysRemaining < 0) {
      return (
        <span className="font-mono text-sm font-semibold theme-muted tabular-nums">
          {Math.abs(daysRemaining)}d ago
        </span>
      );
    }
    return (
      <div className="flex items-baseline gap-1.5">
        <span
          className={`font-mono font-bold tabular-nums tracking-tight ${
            daysRemaining <= 14
              ? 'text-rose-500'
              : daysRemaining <= 45
                ? 'text-amber-500'
                : 'text-accent'
          } ${compact ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'}`}
        >
          {daysRemaining}
        </span>
        <span className="text-xs font-semibold theme-muted">
          {daysRemaining === 1 ? 'day left' : 'days left'}
        </span>
      </div>
    );
  };

  return (
    <section
      aria-label="Target Exam Countdown"
      className={`tactile-card theme-surface border rounded-2xl text-left transition-colors ${
        compact ? 'px-4 py-3.5' : 'p-4 sm:p-5'
      }`}
    >
      {!editing ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-accent-soft text-accent flex items-center justify-center shrink-0">
              <Target className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
                Target Exam Countdown
              </p>
              {hasTarget ? (
                <>
                  <h2 className="text-sm sm:text-base font-bold theme-text truncate">
                    {cleanName || 'Target Exam'}
                  </h2>
                  <p className="inline-flex items-center gap-1.5 text-xs theme-muted truncate">
                    <Calendar className="w-3 h-3 shrink-0" />
                    <span>
                      {validDate ? formatDateHuman(validDate) : 'No exam date picked yet'}
                    </span>
                  </p>
                </>
              ) : (
                <>
                  <h2 className="text-sm font-bold theme-text">
                    Set Your Upcoming Exam Target
                  </h2>
                  <p className="text-xs theme-muted">
                    Track exact days remaining for SSC, Railways, UPSC, or State exams
                  </p>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
            {hasTarget && renderCountdownReadout()}

            <button
              type="button"
              onClick={() => setEditing(true)}
              className="tactile-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold theme-inset border rounded-xl theme-text hover:border-accent transition-colors whitespace-nowrap shrink-0"
            >
              <Pencil className="w-3.5 h-3.5 text-accent shrink-0" />
              <span>{hasTarget ? 'Edit Target' : 'Set Exam Target'}</span>
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-accent shrink-0" />
              <span className="text-xs sm:text-sm font-bold theme-text">
                Customize Target Exam Countdown
              </span>
            </div>
            <button
              type="button"
              aria-label="Cancel editing target exam"
              onClick={() => {
                setNameDraft(examName);
                setDateDraft(examDate);
                setEditing(false);
              }}
              className="p-1.5 theme-inset border rounded-lg theme-muted hover:theme-text"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {EXAM_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setNameDraft(preset)}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap ${
                  nameDraft.trim() === preset
                    ? 'btn-accent border-transparent'
                    : 'theme-inset theme-text hover:border-accent'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-6 space-y-1">
              <label className="block text-[11px] font-semibold theme-muted">
                Exam Name
              </label>
              <input
                type="text"
                maxLength={80}
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                placeholder="e.g. SSC CGL Tier-1, RRB NTPC"
                className="w-full px-3 py-2 text-xs theme-inset border rounded-lg theme-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              />
            </div>

            <div className="sm:col-span-4 space-y-1">
              <label className="block text-[11px] font-semibold theme-muted">
                Exam Date
              </label>
              <input
                type="date"
                min={MIN_DATE_ISO}
                max={MAX_DATE_ISO}
                value={dateDraft}
                onChange={(e) => setDateDraft(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums theme-inset border rounded-lg theme-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              />
            </div>

            <div className="sm:col-span-2 flex items-end gap-1.5">
              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold btn-accent rounded-lg whitespace-nowrap"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save</span>
              </button>
              {hasTarget && (
                <button
                  type="button"
                  title="Clear target exam"
                  aria-label="Clear target exam"
                  onClick={handleClear}
                  className="p-2 text-rose-500 theme-inset border rounded-lg hover:bg-rose-500/10 shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </form>
      )}
    </section>
  );
};
