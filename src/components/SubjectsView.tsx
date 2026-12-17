import React, { useMemo } from 'react';
import { Pencil, Trash2, Plus } from 'lucide-react';
import {
  StudySession,
  StudyTask,
  Subject,
  formatDuration,
  getColorTheme,
} from '../types/timetable';

interface SubjectsViewProps {
  subjects: Subject[];
  sessions: StudySession[];
  tasks: StudyTask[];
  onAddSubject: () => void;
  onEditSubject: (subject: Subject) => void;
  onDeleteSubject: (subject: Subject) => void;
}

export const SubjectsView: React.FC<SubjectsViewProps> = ({
  subjects,
  sessions,
  tasks,
  onAddSubject,
  onEditSubject,
  onDeleteSubject,
}) => {
  const statsBySubject = useMemo(() => {
    const map = new Map<
      string,
      { scheduledMinutes: number; sessionCount: number; pendingTasks: number; focusMinutes: number }
    >();
    for (const sub of subjects) {
      map.set(sub.id, {
        scheduledMinutes: 0,
        sessionCount: 0,
        pendingTasks: 0,
        focusMinutes: 0,
      });
    }
    for (const s of sessions) {
      const entry = map.get(s.subjectId);
      if (entry) {
        entry.scheduledMinutes += s.durationMinutes;
        entry.sessionCount += 1;
        entry.focusMinutes += s.focusMinutesLogged;
      }
    }
    for (const t of tasks) {
      if (!t.completed) {
        const entry = map.get(t.subjectId);
        if (entry) entry.pendingTasks += 1;
      }
    }
    return map;
  }, [subjects, sessions, tasks]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
            Subjects & Weekly Targets
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Organize courses, instructors, and compare scheduled timetable hours against weekly study goals.
          </p>
        </div>

        <button
          type="button"
          onClick={onAddSubject}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-lg hover:bg-slate-800 dark:hover:bg-white transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Subject</span>
        </button>
      </div>

      {subjects.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            No subjects configured yet. Add your first course to start scheduling study blocks.
          </p>
          <button
            type="button"
            onClick={onAddSubject}
            className="px-4 py-2 text-sm font-medium btn-accent rounded-lg transition-colors"
          >
            Create First Subject
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {subjects.map((subject) => {
            const theme = getColorTheme(subject.color);
            const stat = statsBySubject.get(subject.id) ?? {
              scheduledMinutes: 0,
              sessionCount: 0,
              pendingTasks: 0,
              focusMinutes: 0,
            };
            const target = Math.max(60, subject.weeklyTargetMinutes);
            const pct = Math.min(100, Math.round((stat.scheduledMinutes / target) * 100));

            return (
              <div
                key={subject.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between"
              >
                <div className={`h-1.5 w-full ${theme.bar}`} />
                <div className="p-5 flex-1 flex flex-col justify-between space-y-5">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-2">
                          <span
                            className={`w-2.5 h-2.5 rounded-xs shrink-0 ${theme.swatch}`}
                            aria-hidden="true"
                          />
                          <span>{subject.code || 'Course'}</span>
                          {subject.instructor && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{subject.instructor}</span>
                            </>
                          )}
                        </p>
                        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50 truncate">
                          {subject.name}
                        </h3>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          aria-label={`Edit ${subject.name}`}
                          onClick={() => onEditSubject(subject)}
                          className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${subject.name}`}
                          onClick={() => onDeleteSubject(subject)}
                          className="p-2 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-md transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="text-slate-600 dark:text-slate-400">
                        Scheduled vs Target
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                        {formatDuration(stat.scheduledMinutes)} /{' '}
                        {formatDuration(subject.weeklyTargetMinutes)}
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-200 ${theme.bar}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums pt-1">
                      <span>{stat.sessionCount} weekly blocks</span>
                      <span>{stat.pendingTasks} open tasks</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
