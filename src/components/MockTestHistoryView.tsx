import React, { useMemo, useState } from 'react';
import { Award, Calendar, Clock, FileCheck2, Search, TrendingUp } from 'lucide-react';
import { MockTestLog } from '../types/timetable';
import { formatDateHuman } from '../utils/calendar2026_2027';

interface MockTestHistoryViewProps {
  mockTests: Record<string, MockTestLog>;
  onOpenDate: (iso: string) => void;
}

export const MockTestHistoryView: React.FC<MockTestHistoryViewProps> = ({
  mockTests,
  onOpenDate,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const enabledTests = useMemo(() => {
    return Object.values(mockTests)
      .filter((m) => m.enabled)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [mockTests]);

  const filteredTests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return enabledTests;
    return enabledTests.filter(
      (t) =>
        t.examName.toLowerCase().includes(q) ||
        t.weakTopics.toLowerCase().includes(q) ||
        t.date.includes(q),
    );
  }, [enabledTests, searchQuery]);

  const metrics = useMemo(() => {
    if (enabledTests.length === 0) {
      return { count: 0, bestPct: 0, avgPct: 0, avgTime: 0 };
    }
    const bestPct = Math.max(...enabledTests.map((t) => t.percentage));
    const avgPct =
      Math.round(
        (enabledTests.reduce((s, t) => s + t.percentage, 0) / enabledTests.length) *
          10,
      ) / 10;
    const avgTime = Math.round(
      enabledTests.reduce((s, t) => s + t.timeTakenMinutes, 0) / enabledTests.length,
    );
    return {
      count: enabledTests.length,
      bestPct: Math.round(bestPct * 10) / 10,
      avgPct,
      avgTime,
    };
  }, [enabledTests]);

  const chronologicalForChart = useMemo(() => {
    return [...enabledTests].reverse().slice(-14);
  }, [enabledTests]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl font-bold theme-text">Mock Test History</h1>
          <p className="text-sm theme-muted">
            Track exam scores, time taken, and weak topics across all logged mock tests.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 theme-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by exam or weak topic..."
            className="w-full pl-9 pr-3 py-2 text-xs theme-surface border rounded-lg theme-text placeholder:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          />
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="theme-surface border rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-black/10 dark:divide-white/10">
        <div className="p-4 sm:p-5 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-medium theme-muted">
            <FileCheck2 className="w-3.5 h-3.5 text-accent" />
            <span>Tests Logged</span>
          </div>
          <p className="font-mono text-2xl font-semibold theme-text tabular-nums">
            {metrics.count}
          </p>
        </div>
        <div className="p-4 sm:p-5 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-medium theme-muted">
            <Award className="w-3.5 h-3.5 text-emerald-500" />
            <span>Best Score</span>
          </div>
          <p className="font-mono text-2xl font-semibold theme-text tabular-nums">
            {metrics.bestPct}%
          </p>
        </div>
        <div className="p-4 sm:p-5 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-medium theme-muted">
            <TrendingUp className="w-3.5 h-3.5 text-accent" />
            <span>Average Score</span>
          </div>
          <p className="font-mono text-2xl font-semibold theme-text tabular-nums">
            {metrics.avgPct}%
          </p>
        </div>
        <div className="p-4 sm:p-5 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-medium theme-muted">
            <Clock className="w-3.5 h-3.5 text-amber-500" />
            <span>Avg Time Taken</span>
          </div>
          <p className="font-mono text-2xl font-semibold theme-text tabular-nums">
            {metrics.avgTime} mins
          </p>
        </div>
      </div>

      {/* Visual Score Progression Chart */}
      {chronologicalForChart.length > 0 && (
        <div className="theme-surface border rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold theme-text">
                Score Progression
              </h2>
              <p className="text-xs theme-muted">
                Percentage trend across your latest {chronologicalForChart.length} mock tests
              </p>
            </div>
            <span className="text-xs font-mono theme-muted tabular-nums">
              0% – 100%
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-3 pt-2">
            {chronologicalForChart.map((t) => {
              const barPct = Math.max(4, Math.min(100, t.percentage));
              return (
                <button
                  key={t.date}
                  type="button"
                  onClick={() => onOpenDate(t.date)}
                  className="theme-inset border rounded-lg p-3 flex flex-col items-center gap-2 hover:border-accent transition-colors text-center"
                >
                  <span className="font-mono text-xs font-bold text-accent tabular-nums">
                    {t.percentage.toFixed(1)}%
                  </span>
                  <div className="w-full h-24 bg-black/10 dark:bg-white/10 rounded-md flex items-end overflow-hidden p-1">
                    <div
                      className="w-full bg-accent-solid rounded-sm transition-all duration-300"
                      style={{ height: `${barPct}%` }}
                    />
                  </div>
                  <div className="w-full min-w-0">
                    <p className="text-[11px] font-semibold theme-text truncate">
                      {t.examName || 'Mock Test'}
                    </p>
                    <p className="text-[10px] font-mono theme-muted tabular-nums">
                      {t.date.slice(5)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Mock Test Records List */}
      {filteredTests.length === 0 ? (
        <div className="theme-surface border rounded-xl p-10 text-center space-y-2">
          <p className="text-sm font-semibold theme-text">
            {enabledTests.length === 0
              ? 'No mock tests recorded yet'
              : 'No mock tests match your filter'}
          </p>
          <p className="text-xs theme-muted max-w-md mx-auto">
            Turn on &ldquo;Mock Test Taken Today&rdquo; on any date in Daily Schedule to log your exam name, marks scored, time taken, and weak topics.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTests.map((t) => (
            <div
              key={t.date}
              className="theme-surface border rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 text-[11px] font-semibold rounded bg-accent-soft text-accent">
                    Mock Test
                  </span>
                  <span className="font-mono text-xs theme-muted tabular-nums inline-flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {formatDateHuman(t.date)}
                  </span>
                  <span className="font-mono text-xs theme-muted tabular-nums">
                    &middot; {t.timeTakenMinutes} mins
                  </span>
                </div>

                <h3 className="text-base font-semibold theme-text">
                  {t.examName || 'Untitled Mock Test'}
                </h3>

                {t.weakTopics && (
                  <p className="text-xs theme-muted leading-relaxed">
                    <strong className="theme-text font-medium">Weak topics / mistakes:</strong>{' '}
                    {t.weakTopics}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between md:justify-end gap-4 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 theme-border">
                <div className="text-left md:text-right">
                  <p className="font-mono text-lg font-bold theme-text tabular-nums">
                    {t.marksScored} / {t.totalMarks}
                  </p>
                  <p className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {t.percentage.toFixed(1)}% score
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenDate(t.date)}
                  className="px-3 py-2 text-xs font-medium theme-inset border rounded-lg hover:border-accent transition-colors whitespace-nowrap"
                >
                  Open Date
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
