import React, { useMemo } from 'react';
import { BarChart3, Flame } from 'lucide-react';
import {
  DEFAULT_DAILY_SCHEDULE,
  DailyLog,
  DayTemplate,
  getColorTheme,
} from '../types/timetable';
import { addDaysIso, parseIsoDate } from '../utils/calendar2026_2027';

interface WeeklyStudyChartProps {
  selectedDate: string;
  dayTemplates: Record<string, DayTemplate>;
  dailyLogs: Record<string, DailyLog>;
  studyStreak: number;
}

interface DaySubjectSegment {
  subject: string;
  minutes: number;
  barClass: string;
}

interface DayBarEntry {
  iso: string;
  shortDay: string;
  dayNumber: string;
  totalMinutes: number;
  segments: DaySubjectSegment[];
  isSelected: boolean;
}

export const WeeklyStudyChart: React.FC<WeeklyStudyChartProps> = ({
  selectedDate,
  dayTemplates,
  dailyLogs,
  studyStreak,
}) => {
  const { days, maxDayMinutes, totalSevenDayMinutes, legendItems } = useMemo(() => {
    const defaultBlocks = dayTemplates['default']?.blocks ?? DEFAULT_DAILY_SCHEDULE;
    const subjectColorMap = new Map<string, string>();
    const dayEntries: DayBarEntry[] = [];
    let highestDayMinutes = 60;
    let totalMins = 0;

    for (let offset = -6; offset <= 0; offset += 1) {
      const dIso = addDaysIso(selectedDate, offset);
      const dayBlocks = dayTemplates[dIso]?.blocks ?? defaultBlocks;
      const log = dailyLogs[dIso];
      const completedIds = new Set(log?.completedBlockIds ?? []);
      const perSubject = new Map<string, DaySubjectSegment>();

      let dayMins = 0;
      for (const blk of dayBlocks) {
        if (!completedIds.has(blk.id)) continue;
        const name = blk.subjectName.trim() || 'Study';
        const barClass = getColorTheme(blk.color).bar;
        subjectColorMap.set(name, barClass);

        const prev = perSubject.get(name) ?? {
          subject: name,
          minutes: 0,
          barClass,
        };
        prev.minutes += blk.timerMinutes;
        dayMins += blk.timerMinutes;
        perSubject.set(name, prev);
      }

      const catchUpMins = Math.max(0, log?.catchUpMinutes ?? 0);
      if (catchUpMins > 0) {
        const catchLabel = 'Catch-Up Study';
        subjectColorMap.set(catchLabel, 'bg-emerald-500');
        perSubject.set(catchLabel, {
          subject: catchLabel,
          minutes: catchUpMins,
          barClass: 'bg-emerald-500',
        });
        dayMins += catchUpMins;
      }

      if (dayMins > highestDayMinutes) {
        highestDayMinutes = dayMins;
      }
      totalMins += dayMins;

      const parsed = parseIsoDate(dIso);
      const shortDay = parsed.toLocaleDateString('en-US', { weekday: 'short' });
      const dayNumber = String(parsed.getDate());

      dayEntries.push({
        iso: dIso,
        shortDay,
        dayNumber,
        totalMinutes: dayMins,
        segments: Array.from(perSubject.values()),
        isSelected: dIso === selectedDate,
      });
    }

    const legend = Array.from(subjectColorMap.entries()).map(([subject, barClass]) => ({
      subject,
      barClass,
    }));

    return {
      days: dayEntries,
      maxDayMinutes: highestDayMinutes,
      totalSevenDayMinutes: totalMins,
      legendItems: legend,
    };
  }, [selectedDate, dayTemplates, dailyLogs]);

  const totalHoursLabel = (totalSevenDayMinutes / 60).toFixed(1);

  return (
    <div className="theme-surface border rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-accent-soft text-accent flex items-center justify-center shrink-0">
            <BarChart3 className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold theme-text">
              Last 7 Days Study Hours (By Subject)
            </h2>
            <p className="text-xs theme-muted font-mono tabular-nums">
              {days[0]?.iso} to {days[days.length - 1]?.iso} &middot;{' '}
              <strong className="theme-text">{totalHoursLabel} hrs</strong> studied
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 text-xs font-semibold theme-text">
          <Flame className="w-4 h-4 text-amber-500 shrink-0" />
          <span className="font-mono tabular-nums">{studyStreak}d streak</span>
        </div>
      </div>

      {/* 7-Day Stacked Vertical Bar Chart */}
      <div className="theme-inset border rounded-xl px-3 pt-5 pb-3 sm:px-5">
        <div className="grid grid-cols-7 gap-2 sm:gap-4 items-end h-44">
          {days.map((day) => {
            const totalHeightPct =
              day.totalMinutes > 0
                ? Math.max(8, Math.round((day.totalMinutes / maxDayMinutes) * 100))
                : 0;
            const hoursFormatted =
              day.totalMinutes === 0
                ? '0h'
                : `${(day.totalMinutes / 60).toFixed(1)}h`;

            return (
              <div
                key={day.iso}
                className="flex flex-col items-center justify-end h-full gap-1.5 min-w-0"
              >
                <span
                  className={`font-mono text-[10px] sm:text-[11px] tabular-nums leading-none ${
                    day.totalMinutes > 0 ? 'theme-text font-semibold' : 'theme-muted'
                  }`}
                >
                  {hoursFormatted}
                </span>

                <div className="w-full max-w-[38px] flex-1 flex items-end justify-center">
                  {day.totalMinutes > 0 ? (
                    <div
                      title={`${day.iso}: ${day.segments.map((s) => `${s.subject} ${(s.minutes / 60).toFixed(1)}h`).join(', ')}`}
                      className={`w-full rounded-t-lg overflow-hidden flex flex-col-reverse border border-black/10 dark:border-white/15 shadow-xs ${
                        day.isSelected ? 'ring-2 ring-accent/70' : ''
                      }`}
                      style={{ height: `${totalHeightPct}%` }}
                    >
                      {day.segments.map((seg) => {
                        const segPct = Math.max(
                          6,
                          Math.round((seg.minutes / day.totalMinutes) * 100),
                        );
                        return (
                          <div
                            key={seg.subject}
                            className={`w-full ${seg.barClass} border-t border-white/20 first:border-t-0`}
                            style={{ height: `${segPct}%` }}
                          />
                        );
                      })}
                    </div>
                  ) : (
                    <div
                      className={`w-full h-1.5 rounded-full bg-black/10 dark:bg-white/10 ${
                        day.isSelected ? 'ring-1 ring-accent/50' : ''
                      }`}
                    />
                  )}
                </div>

                <div className="text-center leading-tight">
                  <span
                    className={`block text-[10px] sm:text-xs font-semibold ${
                      day.isSelected ? 'text-accent' : 'theme-muted'
                    }`}
                  >
                    {day.shortDay}
                  </span>
                  <span
                    className={`block font-mono text-[10px] tabular-nums ${
                      day.isSelected ? 'text-accent font-bold' : 'theme-muted'
                    }`}
                  >
                    {day.dayNumber}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Subject Color Legend (clean dot + label, zero pills) */}
      {legendItems.length > 0 ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
          {legendItems.map((item) => (
            <div key={item.subject} className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className={`w-2.5 h-2.5 rounded-full ${item.barClass} shrink-0`}
              />
              <span className="theme-text font-medium">{item.subject}</span>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs theme-muted">
          Complete subject slots or log catch-up sessions to see your 7-day subject study chart fill up.
        </p>
      )}
    </div>
  );
};
