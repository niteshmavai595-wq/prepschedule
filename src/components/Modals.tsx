import React, { useState } from 'react';
import { X, AlertTriangle, Trash2 } from 'lucide-react';
import {
  DAYS_OF_WEEK,
  SESSION_TYPES,
  SUBJECT_COLORS,
  SessionType,
  StudySession,
  StudyTask,
  Subject,
  SubjectColor,
  TASK_PRIORITIES,
  TaskPriority,
  formatMinutesToTime,
  getIsoDateOffset,
} from '../types/timetable';

// --- Session Modal ---
interface SessionModalProps {
  subjects: Subject[];
  existingSessions: StudySession[];
  initialSession: StudySession | null;
  defaultDayOfWeek: number;
  defaultStartMinutes: number;
  onClose: () => void;
  onSave: (data: {
    subjectId: string;
    title: string;
    dayOfWeek: number;
    startMinutes: number;
    durationMinutes: number;
    sessionType: SessionType;
    location: string;
    notes: string;
    completed: boolean;
  }) => Promise<void>;
  onDelete?: () => Promise<void>;
  onNeedSubject: () => void;
}

export const SessionModal: React.FC<SessionModalProps> = ({
  subjects,
  existingSessions,
  initialSession,
  defaultDayOfWeek,
  defaultStartMinutes,
  onClose,
  onSave,
  onDelete,
  onNeedSubject,
}) => {
  const [subjectId, setSubjectId] = useState(
    initialSession?.subjectId ?? subjects[0]?.id ?? '',
  );
  const [title, setTitle] = useState(initialSession?.title ?? '');
  const [dayOfWeek, setDayOfWeek] = useState(
    initialSession?.dayOfWeek ?? defaultDayOfWeek,
  );
  const [startMinutes, setStartMinutes] = useState(
    initialSession?.startMinutes ?? defaultStartMinutes,
  );
  const [durationMinutes, setDurationMinutes] = useState(
    initialSession?.durationMinutes ?? 60,
  );
  const [sessionType, setSessionType] = useState<SessionType>(
    initialSession?.sessionType ?? 'Deep Study',
  );
  const [location, setLocation] = useState(initialSession?.location ?? '');
  const [notes, setNotes] = useState(initialSession?.notes ?? '');
  const [completed, setCompleted] = useState(initialSession?.completed ?? false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const timeOptions: number[] = [];
  for (let m = 360; m <= 1290; m += 30) {
    timeOptions.push(m);
  }

  const endMinutes = startMinutes + durationMinutes;
  const overlapping = existingSessions.find(
    (s) =>
      s.id !== initialSession?.id &&
      s.dayOfWeek === dayOfWeek &&
      s.startMinutes < endMinutes &&
      s.startMinutes + s.durationMinutes > startMinutes,
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectId) {
      setFormError('Please create or select a subject first.');
      return;
    }
    if (!title.trim()) {
      setFormError('Please enter a session title.');
      return;
    }
    setSubmitting(true);
    setFormError('');
    try {
      await onSave({
        subjectId,
        title,
        dayOfWeek,
        startMinutes,
        durationMinutes,
        sessionType,
        location,
        notes,
        completed,
      });
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save session.');
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="session-modal-title"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 id="session-modal-title" className="text-base font-semibold text-slate-900 dark:text-slate-50">
            {initialSession ? 'Edit Study Block' : 'Schedule Study Block'}
          </h2>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {subjects.length === 0 ? (
            <div className="bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 rounded-lg p-4 flex items-center justify-between gap-3">
              <p className="text-xs text-amber-900 dark:text-amber-200">
                Create a subject before scheduling timetable blocks.
              </p>
              <button
                type="button"
                onClick={onNeedSubject}
                className="px-3 py-1.5 text-xs font-medium bg-amber-900 text-white rounded-md whitespace-nowrap"
              >
                Add Subject
              </button>
            </div>
          ) : (
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Subject
              </label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                {subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.code ? `${sub.code} — ${sub.name}` : sub.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Topic or Session Title
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Eigenvalues Problem Set Review"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Day
              </label>
              <select
                value={dayOfWeek}
                onChange={(e) => setDayOfWeek(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              >
                {DAYS_OF_WEEK.map((d) => (
                  <option key={d.index} value={d.index}>
                    {d.full}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Start Time
              </label>
              <select
                value={startMinutes}
                onChange={(e) => setStartMinutes(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              >
                {timeOptions.map((mins) => (
                  <option key={mins} value={mins}>
                    {formatMinutesToTime(mins)}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Duration
              </label>
              <select
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              >
                {[30, 45, 60, 90, 120, 150, 180, 240].map((dur) => (
                  <option key={dur} value={dur}>
                    {dur} min
                  </option>
                ))}
              </select>
            </div>
          </div>

          {overlapping && (
            <div className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 rounded-lg p-3">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <span>
                Overlaps with "{overlapping.title}" ({formatMinutesToTime(overlapping.startMinutes)}–
                {formatMinutesToTime(overlapping.startMinutes + overlapping.durationMinutes)}). Both will appear side by side.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Session Type
              </label>
              <select
                value={sessionType}
                onChange={(e) => setSessionType(e.target.value as SessionType)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              >
                {SESSION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Location / Room
              </label>
              <input
                type="text"
                maxLength={80}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Library 3F or Hall B"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Study Notes
            </label>
            <textarea
              rows={2}
              maxLength={400}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Chapters, practice problems, or prep checklist..."
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 resize-none"
            />
          </div>

          {initialSession && (
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 pt-1">
              <input
                type="checkbox"
                checked={completed}
                onChange={(e) => setCompleted(e.target.checked)}
                className="rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-600"
              />
              <span>Mark this session completed for the week</span>
            </label>
          )}

          {formError && (
            <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{formError}</p>
          )}

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            {initialSession && onDelete ? (
              <button
                type="button"
                disabled={submitting}
                onClick={async () => {
                  setSubmitting(true);
                  try {
                    await onDelete();
                    onClose();
                  } finally {
                    setSubmitting(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || subjects.length === 0}
                className="px-4 py-2 text-sm font-medium btn-accent rounded-lg disabled:opacity-50 transition-colors"
              >
                {submitting ? 'Saving...' : 'Save Block'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

// --- Subject Modal ---
interface SubjectModalProps {
  initialSubject: Subject | null;
  onClose: () => void;
  onSave: (data: {
    name: string;
    code: string;
    instructor: string;
    color: SubjectColor;
    weeklyTargetMinutes: number;
  }) => Promise<void>;
}

export const SubjectModal: React.FC<SubjectModalProps> = ({
  initialSubject,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState(initialSubject?.name ?? '');
  const [code, setCode] = useState(initialSubject?.code ?? '');
  const [instructor, setInstructor] = useState(initialSubject?.instructor ?? '');
  const [color, setColor] = useState<SubjectColor>(initialSubject?.color ?? 'cobalt');
  const [targetHours, setTargetHours] = useState(
    initialSubject ? Math.round((initialSubject.weeklyTargetMinutes / 60) * 10) / 10 : 5,
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter a subject name.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onSave({
        name,
        code,
        instructor,
        color,
        weeklyTargetMinutes: Math.round(targetHours * 60),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save subject.');
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="subject-modal-title"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 id="subject-modal-title" className="text-base font-semibold text-slate-900 dark:text-slate-50">
            {initialSubject ? 'Edit Subject' : 'Add Subject'}
          </h2>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Subject Name
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Organic Chemistry"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Course Code
              </label>
              <input
                type="text"
                maxLength={24}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. CHEM 210"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Weekly Target (hrs)
              </label>
              <input
                type="number"
                min={0}
                max={60}
                step={0.5}
                value={targetHours}
                onChange={(e) => setTargetHours(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Instructor
            </label>
            <input
              type="text"
              maxLength={80}
              value={instructor}
              onChange={(e) => setInstructor(e.target.value)}
              placeholder="e.g. Dr. Hannah Lee"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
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
                      ? 'border-slate-900 dark:border-slate-100 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-50'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                  }`}
                >
                  <span className={`w-3 h-3 rounded-xs shrink-0 ${c.swatch}`} />
                  <span className="truncate">{c.label}</span>
                </button>
              ))}
            </div>
          </div>

          {error && <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{error}</p>}

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium btn-accent rounded-lg disabled:opacity-50 transition-colors"
            >
              {submitting ? 'Saving...' : 'Save Subject'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// --- Task Modal ---
interface TaskModalProps {
  subjects: Subject[];
  initialTask: StudyTask | null;
  onClose: () => void;
  onSave: (data: {
    subjectId: string;
    title: string;
    dueDate: string;
    priority: TaskPriority;
    completed: boolean;
  }) => Promise<void>;
  onNeedSubject: () => void;
}

export const TaskModal: React.FC<TaskModalProps> = ({
  subjects,
  initialTask,
  onClose,
  onSave,
  onNeedSubject,
}) => {
  const [subjectId, setSubjectId] = useState(
    initialTask?.subjectId ?? subjects[0]?.id ?? '',
  );
  const [title, setTitle] = useState(initialTask?.title ?? '');
  const [dueDate, setDueDate] = useState(
    initialTask?.dueDate ?? getIsoDateOffset(3),
  );
  const [priority, setPriority] = useState<TaskPriority>(
    initialTask?.priority ?? 'Normal',
  );
  const [completed, setCompleted] = useState(initialTask?.completed ?? false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectId) {
      setError('Please create or select a subject first.');
      return;
    }
    if (!title.trim()) {
      setError('Please enter an assignment title.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onSave({ subjectId, title, dueDate, priority, completed });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save assignment.');
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-modal-title"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 id="task-modal-title" className="text-base font-semibold text-slate-900 dark:text-slate-50">
            {initialTask ? 'Edit Assignment' : 'Add Assignment'}
          </h2>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {subjects.length === 0 ? (
            <div className="bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 rounded-lg p-4 flex items-center justify-between gap-3">
              <p className="text-xs text-amber-900 dark:text-amber-200">
                Create a subject before adding assignments.
              </p>
              <button
                type="button"
                onClick={onNeedSubject}
                className="px-3 py-1.5 text-xs font-medium bg-amber-900 text-white rounded-md whitespace-nowrap"
              >
                Add Subject
              </button>
            </div>
          ) : (
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Subject
              </label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              >
                {subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.code ? `${sub.code} — ${sub.name}` : sub.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Assignment / Exam Title
            </label>
            <input
              type="text"
              required
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Problem Set 5: Fourier Series"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Due Date
              </label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              >
                {TASK_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {error && <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{error}</p>}

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || subjects.length === 0}
              className="px-4 py-2 text-sm font-medium btn-accent rounded-lg disabled:opacity-50 transition-colors"
            >
              {submitting ? 'Saving...' : 'Save Assignment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
