import React, { useMemo, useState } from 'react';
import {
  BookOpenCheck,
  Check,
  Flame,
  Minus,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  SYLLABUS_SUBJECT_META,
  SpacedRevisionRecommendation,
  SyllabusSubjectId,
  SyllabusTopic,
  getColorTheme,
  getSpacedRevisionStatus,
  sanitizePlainText,
} from '../types/timetable';

interface BatchSyllabusViewProps {
  syllabusTopics: SyllabusTopic[];
  todayIso: string;
  onToggleClassCompleted: (topic: SyllabusTopic) => Promise<void>;
  onUpdateClassNotes: (topic: SyllabusTopic, notes: string) => Promise<void>;
  onIncrementRevision: (topic: SyllabusTopic) => Promise<void>;
  onDecrementRevision: (topic: SyllabusTopic) => Promise<void>;
  onAddCustomTopic: (
    subject: SyllabusSubjectId,
    title: string,
    notes: string,
  ) => Promise<void>;
  onDeleteCustomTopic: (topic: SyllabusTopic) => Promise<void>;
  onNotify: (msg: string) => void;
}

const SUBJECT_FILTER_ORDER: SyllabusSubjectId[] = ['maths', 'reasoning', 'english'];

export const BatchSyllabusView: React.FC<BatchSyllabusViewProps> = ({
  syllabusTopics,
  todayIso,
  onToggleClassCompleted,
  onUpdateClassNotes,
  onIncrementRevision,
  onDecrementRevision,
  onAddCustomTopic,
  onDeleteCustomTopic,
  onNotify,
}) => {
  const [selectedSubject, setSelectedSubject] = useState<'all' | SyllabusSubjectId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyDueFilter, setOnlyDueFilter] = useState(false);

  // Add Custom Topic form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTopicSubject, setNewTopicSubject] = useState<SyllabusSubjectId>('maths');
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [newTopicNotes, setNewTopicNotes] = useState('');
  const [savingNewTopic, setSavingNewTopic] = useState(false);

  // Inline note edits buffered locally before blur/Enter
  const [notesDraftById, setNotesDraftById] = useState<Record<string, string>>({});
  const [busyTopicId, setBusyTopicId] = useState<string | null>(null);

  const spacedStatusById = useMemo(() => {
    const map = new Map<string, SpacedRevisionRecommendation | null>();
    for (const topic of syllabusTopics) {
      map.set(topic.id, getSpacedRevisionStatus(topic, todayIso));
    }
    return map;
  }, [syllabusTopics, todayIso]);

  const suggestedRevisions = useMemo(() => {
    const due: SpacedRevisionRecommendation[] = [];
    for (const topic of syllabusTopics) {
      const rec = spacedStatusById.get(topic.id);
      if (rec && rec.isDue) {
        due.push(rec);
      }
    }
    return due.sort((a, b) => b.urgencyScore - a.urgencyScore);
  }, [syllabusTopics, spacedStatusById]);

  const subjectStats = useMemo(() => {
    const stats: Record<
      SyllabusSubjectId,
      { total: number; completed: number; revisions: number; due: number }
    > = {
      maths: { total: 0, completed: 0, revisions: 0, due: 0 },
      reasoning: { total: 0, completed: 0, revisions: 0, due: 0 },
      english: { total: 0, completed: 0, revisions: 0, due: 0 },
    };
    for (const t of syllabusTopics) {
      const bucket = stats[t.subject];
      bucket.total += 1;
      if (t.classCompleted) bucket.completed += 1;
      bucket.revisions += t.revisionCount;
      if (spacedStatusById.get(t.id)?.isDue) bucket.due += 1;
    }
    return stats;
  }, [syllabusTopics, spacedStatusById]);

  const overallStats = useMemo(() => {
    const total = syllabusTopics.length;
    const completed = syllabusTopics.filter((t) => t.classCompleted).length;
    const totalRevisions = syllabusTopics.reduce((sum, t) => sum + t.revisionCount, 0);
    return {
      total,
      completed,
      percent: total > 0 ? Math.round((completed / total) * 100) : 0,
      totalRevisions,
      dueCount: suggestedRevisions.length,
    };
  }, [syllabusTopics, suggestedRevisions.length]);

  const filteredTopics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return syllabusTopics.filter((topic) => {
      if (selectedSubject !== 'all' && topic.subject !== selectedSubject) {
        return false;
      }
      if (onlyDueFilter && !spacedStatusById.get(topic.id)?.isDue) {
        return false;
      }
      if (q) {
        const hay = `${topic.title} ${topic.teacherName} ${topic.classNotes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [syllabusTopics, selectedSubject, onlyDueFilter, searchQuery, spacedStatusById]);

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = sanitizePlainText(newTopicTitle, 140);
    if (!cleanTitle) {
      onNotify('Enter a chapter or topic name first.');
      return;
    }
    setSavingNewTopic(true);
    try {
      await onAddCustomTopic(
        newTopicSubject,
        cleanTitle,
        sanitizePlainText(newTopicNotes, 200),
      );
      setNewTopicTitle('');
      setNewTopicNotes('');
      setShowAddForm(false);
    } finally {
      setSavingNewTopic(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Summary KPIs */}
      <div className="theme-surface border rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <BookOpenCheck className="w-5 h-5 text-accent shrink-0" />
              <h1 className="text-xl sm:text-2xl font-bold theme-text tracking-tight">
                🎓 Paid Batch Syllabus &amp; Revision Tracker
              </h1>
            </div>
            <p className="text-xs theme-muted">
              Track class completion, quick class notes, and 1x / 2x / 3x+ revisions with automatic 3-7-21 day spaced revision reminders.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              if (selectedSubject !== 'all') {
                setNewTopicSubject(selectedSubject);
              }
              setShowAddForm((v) => !v);
            }}
            className="tactile-btn inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold btn-accent rounded-xl transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>+ Add Custom Topic</span>
          </button>
        </div>

        {/* Add Custom Topic Panel */}
        {showAddForm && (
          <form
            onSubmit={(e) => void handleAddSubmit(e)}
            className="theme-inset border border-accent/45 rounded-xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs sm:text-sm font-bold theme-text">
                Add Custom Paid Batch Chapter / Topic
              </h2>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="text-xs theme-muted hover:theme-text"
              >
                Cancel
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <select
                aria-label="Custom topic subject"
                value={newTopicSubject}
                onChange={(e) => setNewTopicSubject(e.target.value as SyllabusSubjectId)}
                className="px-3 py-2 text-xs font-medium theme-surface border rounded-lg theme-text"
              >
                {SUBJECT_FILTER_ORDER.map((subId) => (
                  <option key={subId} value={subId} className="text-slate-900 bg-white">
                    {SYLLABUS_SUBJECT_META[subId].label} — {SYLLABUS_SUBJECT_META[subId].teacherName}
                  </option>
                ))}
              </select>

              <input
                type="text"
                maxLength={140}
                required
                value={newTopicTitle}
                onChange={(e) => setNewTopicTitle(e.target.value)}
                placeholder="Topic / Chapter name (e.g. Prism & Pyramid)"
                className="px-3 py-2 text-xs theme-surface border rounded-lg theme-text"
              />

              <input
                type="text"
                maxLength={200}
                value={newTopicNotes}
                onChange={(e) => setNewTopicNotes(e.target.value)}
                placeholder="Class notes (optional, e.g. Class 1-4 Done)"
                className="px-3 py-2 text-xs theme-surface border rounded-lg theme-text"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingNewTopic || !newTopicTitle.trim()}
                className="px-4 py-2 text-xs font-semibold btn-accent rounded-lg disabled:opacity-50"
              >
                {savingNewTopic ? 'Adding...' : 'Save Custom Topic'}
              </button>
            </div>
          </form>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="theme-inset border rounded-xl p-3 space-y-1">
            <span className="text-[11px] font-semibold theme-muted block">
              Batch Classes Completed
            </span>
            <p className="text-lg sm:text-xl font-bold font-mono tabular-nums theme-text">
              {overallStats.completed}/{overallStats.total}{' '}
              <span className="text-xs font-medium text-accent">
                ({overallStats.percent}%)
              </span>
            </p>
          </div>
          <div className="theme-inset border rounded-xl p-3 space-y-1">
            <span className="text-[11px] font-semibold theme-muted block">
              Total Revisions Logged
            </span>
            <p className="text-lg sm:text-xl font-bold font-mono tabular-nums theme-text">
              {overallStats.totalRevisions}x
            </p>
          </div>
          <div className="theme-inset border rounded-xl p-3 space-y-1">
            <span className="text-[11px] font-semibold theme-muted block">
              Suggested Today (3-7-21)
            </span>
            <p className="text-lg sm:text-xl font-bold font-mono tabular-nums text-amber-500">
              {overallStats.dueCount} due
            </p>
          </div>
          <div className="theme-inset border rounded-xl p-3 space-y-1">
            <span className="text-[11px] font-semibold theme-muted block">
              Overall Progress
            </span>
            <div className="pt-1.5">
              <div className="h-2.5 bg-black/15 dark:bg-white/15 rounded-full overflow-hidden">
                <div
                  className="h-full bg-accent-solid rounded-full transition-all duration-300"
                  style={{ width: `${overallStats.percent}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Suggested Revision Today (3-7-21 Day Spaced Revision Banner) */}
      {suggestedRevisions.length > 0 && (
        <div className="theme-surface border border-amber-500/45 rounded-2xl p-4 sm:p-5 space-y-3 bg-amber-500/8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Flame className="w-4 h-4 text-amber-500 shrink-0" />
              <div>
                <h2 className="text-sm font-bold theme-text">
                  🧠 Suggested Revision Today (3-7-21 Rule)
                </h2>
                <p className="text-[11px] theme-muted">
                  Chapters due for Day-1, Day-3, Day-7, or Day-21 spaced revision so concepts never fade
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOnlyDueFilter((v) => !v)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border whitespace-nowrap ${
                onlyDueFilter
                  ? 'btn-accent border-transparent'
                  : 'theme-surface theme-text hover:border-accent'
              }`}
            >
              {onlyDueFilter
                ? 'Showing Due Only (Reset)'
                : `Filter Due Topics (${suggestedRevisions.length})`}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {suggestedRevisions.slice(0, 6).map((rec) => (
              <div
                key={`due_${rec.topic.id}`}
                className="theme-surface border rounded-xl p-3 flex items-center justify-between gap-2.5"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold theme-text truncate">
                    {rec.topic.title}
                  </p>
                  <p className="text-[11px] theme-muted truncate">
                    {rec.topic.teacherName} &middot;{' '}
                    <span className="text-amber-500 font-semibold">{rec.cycleLabel}</span>
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyTopicId === rec.topic.id}
                  onClick={async () => {
                    setBusyTopicId(rec.topic.id);
                    try {
                      await onIncrementRevision(rec.topic);
                    } finally {
                      setBusyTopicId(null);
                    }
                  }}
                  className="tactile-btn px-2.5 py-1.5 text-[11px] font-bold btn-accent rounded-lg whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  +1 Revised ({rec.topic.revisionCount}x)
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Subject Filter Tabs & Search */}
      <div className="theme-surface border rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedSubject('all')}
            className={`tactile-btn px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap ${
              selectedSubject === 'all'
                ? 'btn-accent border-transparent'
                : 'theme-inset theme-text hover:border-accent'
            }`}
          >
            All Subjects ({overallStats.completed}/{overallStats.total})
          </button>

          {SUBJECT_FILTER_ORDER.map((subId) => {
            const meta = SYLLABUS_SUBJECT_META[subId];
            const st = subjectStats[subId];
            const active = selectedSubject === subId;
            return (
              <button
                key={subId}
                type="button"
                onClick={() => setSelectedSubject(subId)}
                className={`tactile-btn px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap ${
                  active
                    ? 'btn-accent border-transparent'
                    : 'theme-inset theme-text hover:border-accent'
                }`}
              >
                {meta.label} &middot; {meta.teacherName} ({st.completed}/{st.total})
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 theme-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search chapters, teachers, or class notes (e.g. Algebra, Class 1-5)..."
              className="w-full pl-9 pr-3 py-2 text-xs theme-inset border rounded-xl theme-text placeholder:opacity-60"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setNewTopicSubject(selectedSubject === 'all' ? 'maths' : selectedSubject);
              setShowAddForm(true);
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold theme-inset border border-accent text-accent rounded-xl hover:bg-accent-soft whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>
              + Add Topic to{' '}
              {selectedSubject === 'all'
                ? 'Batch'
                : SYLLABUS_SUBJECT_META[selectedSubject].label}
            </span>
          </button>
        </div>
      </div>

      {/* Topic List */}
      {filteredTopics.length === 0 ? (
        <div className="theme-surface border rounded-2xl p-10 text-center space-y-2">
          <p className="text-sm font-semibold theme-text">
            No matching syllabus chapters found.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedSubject('all');
              setSearchQuery('');
              setOnlyDueFilter(false);
            }}
            className="px-4 py-2 text-xs font-semibold btn-accent rounded-lg"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredTopics.map((topic) => {
            const meta = SYLLABUS_SUBJECT_META[topic.subject];
            const theme = getColorTheme(meta.color);
            const spaced = spacedStatusById.get(topic.id);
            const noteValue = notesDraftById[topic.id] ?? topic.classNotes;
            const isBusy = busyTopicId === topic.id;

            return (
              <div
                key={topic.id}
                className={`tactile-card theme-surface border rounded-xl overflow-hidden transition-all ${
                  spaced?.isDue ? 'border-amber-500/50' : ''
                }`}
              >
                <div className={`h-1 w-full ${theme.bar}`} />
                <div className="p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
                  {/* Left: Class Completed Checkbox + Chapter Info + Notes */}
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      disabled={isBusy}
                      aria-label={`Mark ${topic.title} class completed`}
                      onClick={async () => {
                        setBusyTopicId(topic.id);
                        try {
                          await onToggleClassCompleted(topic);
                        } finally {
                          setBusyTopicId(null);
                        }
                      }}
                      className={`mt-0.5 w-11 h-11 sm:w-9 sm:h-9 rounded-xl border shrink-0 flex items-center justify-center transition-colors ${
                        topic.classCompleted
                          ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                          : 'theme-inset theme-border theme-muted hover:border-accent'
                      }`}
                    >
                      {topic.classCompleted ? (
                        <Check className="w-5 h-5" />
                      ) : (
                        <span className="text-[11px] font-bold">✓</span>
                      )}
                    </button>

                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-accent">
                          {meta.label} &middot; {topic.teacherName}
                        </span>
                        {topic.isCustom && (
                          <span className="px-2 py-0.5 text-[10px] font-semibold rounded-md theme-inset border theme-muted">
                            Custom Topic
                          </span>
                        )}
                        {topic.classCompleted && (
                          <span className="px-2 py-0.5 text-[10px] font-semibold rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/35">
                            ✓ Class Completed
                          </span>
                        )}
                        {spaced && (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded-md border ${
                              spaced.isDue
                                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/40'
                                : 'theme-inset theme-muted'
                            }`}
                          >
                            <Sparkles className="w-2.5 h-2.5" />
                            <span>
                              {spaced.isDue
                                ? `${spaced.cycleLabel} Due`
                                : `Next (${spaced.cycleLabel}) in ${spaced.daysUntilDue}d`}
                            </span>
                          </span>
                        )}
                      </div>

                      <h3 className="text-sm sm:text-base font-bold theme-text leading-snug">
                        {topic.title}
                      </h3>

                      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                        <input
                          type="text"
                          maxLength={200}
                          aria-label={`Class notes for ${topic.title}`}
                          value={noteValue}
                          onChange={(e) =>
                            setNotesDraftById((prev) => ({
                              ...prev,
                              [topic.id]: e.target.value,
                            }))
                          }
                          onBlur={() => {
                            const cleaned = sanitizePlainText(noteValue, 200);
                            if (cleaned !== topic.classNotes) {
                              void onUpdateClassNotes(topic, cleaned);
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              (e.currentTarget as HTMLInputElement).blur();
                            }
                          }}
                          placeholder="Add class notes (e.g. Class 1-5 Done, Sheet 2 pending)..."
                          className="w-full sm:max-w-md px-3 py-1.5 text-xs theme-inset border rounded-lg theme-text placeholder:opacity-55"
                        />
                        {topic.lastRevisedDate && (
                          <span className="text-[11px] font-mono theme-muted whitespace-nowrap">
                            Last revised: {topic.lastRevisedDate}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: Revision Counter (1x, 2x, 3x...) + +1/-1 Buttons */}
                  <div className="flex flex-wrap items-center justify-end gap-2 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 theme-border">
                    <span
                      className={`px-3 py-1.5 rounded-xl border text-xs font-mono font-bold tabular-nums ${
                        topic.revisionCount >= 3
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-300'
                          : topic.revisionCount >= 1
                            ? 'bg-accent-soft border-accent/40 text-accent'
                            : 'theme-inset theme-muted'
                      }`}
                    >
                      Revision: {topic.revisionCount}x
                    </span>

                    <button
                      type="button"
                      disabled={isBusy || topic.revisionCount <= 0}
                      aria-label={`Decrement revision count for ${topic.title}`}
                      onClick={async () => {
                        setBusyTopicId(topic.id);
                        try {
                          await onDecrementRevision(topic);
                        } finally {
                          setBusyTopicId(null);
                        }
                      }}
                      className="tactile-btn p-2.5 theme-inset border rounded-xl theme-muted hover:theme-text disabled:opacity-35"
                      title="Undo 1 revision"
                    >
                      {topic.revisionCount <= 1 ? (
                        <RotateCcw className="w-3.5 h-3.5" />
                      ) : (
                        <Minus className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={async () => {
                        setBusyTopicId(topic.id);
                        try {
                          await onIncrementRevision(topic);
                        } finally {
                          setBusyTopicId(null);
                        }
                      }}
                      className="tactile-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold btn-accent rounded-xl whitespace-nowrap disabled:opacity-50"
                    >
                      <Plus className="w-3.5 h-3.5 shrink-0" />
                      <span>+1 Revised</span>
                    </button>

                    {topic.isCustom && (
                      <button
                        type="button"
                        disabled={isBusy}
                        aria-label={`Delete custom topic ${topic.title}`}
                        onClick={async () => {
                          setBusyTopicId(topic.id);
                          try {
                            await onDeleteCustomTopic(topic);
                          } finally {
                            setBusyTopicId(null);
                          }
                        }}
                        className="p-2.5 theme-inset border rounded-xl theme-muted hover:text-rose-500 disabled:opacity-40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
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
