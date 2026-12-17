export const MIN_YEAR = 2020;
export const MAX_YEAR = 2085;
export const MIN_DATE_ISO = `${MIN_YEAR}-01-01`;
export const MAX_DATE_ISO = `${MAX_YEAR}-12-31`;

export const LIFETIME_YEARS: number[] = Array.from(
  { length: MAX_YEAR - MIN_YEAR + 1 },
  (_, i) => MIN_YEAR + i,
);

export interface MonthOption {
  key: string; // YYYY-MM
  year: number;
  month: number; // 1..12
  label: string;
  shortLabel: string;
}

export const MONTH_LABELS: { month: number; name: string; short: string }[] = [
  { month: 1, name: 'January', short: 'Jan' },
  { month: 2, name: 'February', short: 'Feb' },
  { month: 3, name: 'March', short: 'Mar' },
  { month: 4, name: 'April', short: 'Apr' },
  { month: 5, name: 'May', short: 'May' },
  { month: 6, name: 'June', short: 'Jun' },
  { month: 7, name: 'July', short: 'Jul' },
  { month: 8, name: 'August', short: 'Aug' },
  { month: 9, name: 'September', short: 'Sep' },
  { month: 10, name: 'October', short: 'Oct' },
  { month: 11, name: 'November', short: 'Nov' },
  { month: 12, name: 'December', short: 'Dec' },
];

export function getMonthsForYear(year: number): MonthOption[] {
  const safeYear = Math.max(MIN_YEAR, Math.min(MAX_YEAR, Math.round(year)));
  return MONTH_LABELS.map((m) => ({
    key: `${safeYear}-${String(m.month).padStart(2, '0')}`,
    year: safeYear,
    month: m.month,
    label: `${m.name} ${safeYear}`,
    shortLabel: `${m.short} ${safeYear}`,
  }));
}

export function getDefaultMonthOptions(): MonthOption[] {
  return getMonthsForYear(new Date().getFullYear());
}

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

export function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function clampDateIso(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return toIsoDate(new Date());
  if (iso < MIN_DATE_ISO) return MIN_DATE_ISO;
  if (iso > MAX_DATE_ISO) return MAX_DATE_ISO;
  return iso;
}

export function getTodayClampedIso(): string {
  return clampDateIso(toIsoDate(new Date()));
}

export function addDaysIso(iso: string, deltaDays: number): string {
  const d = parseIsoDate(iso);
  d.setDate(d.getDate() + deltaDays);
  return clampDateIso(toIsoDate(d));
}

export function isSundayIso(iso: string): boolean {
  return parseIsoDate(iso).getDay() === 0;
}

export function getWeekdayShort(iso: string): string {
  return parseIsoDate(iso).toLocaleDateString('en-US', { weekday: 'short' });
}

export function getWeekdayFull(iso: string): string {
  return parseIsoDate(iso).toLocaleDateString('en-US', { weekday: 'long' });
}

export function formatDateHuman(iso: string): string {
  const d = parseIsoDate(iso);
  return d.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDateLabel(iso: string): string {
  const d = parseIsoDate(iso);
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatTime12h(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(1440, Math.round(totalMinutes)));
  const h24 = Math.floor(clamped / 60) % 24;
  const m = clamped % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function isFutureDateIso(
  dateIso: string,
  todayIso: string = getTodayClampedIso(),
): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(dateIso) && dateIso > todayIso;
}

export function formatFutureSlotBlockedMessage(
  dateIso: string,
  startMinutes: number,
): string {
  return `This session starts on ${formatShortDateLabel(dateIso)} at ${formatTime12h(startMinutes)}.`;
}

export function buildLocalSlotDateTime(
  dateIso: string,
  minutesFromMidnight: number,
): Date {
  const [y, m, d] = dateIso.split('-').map(Number);
  const clampedMins = Math.max(0, Math.min(1440, Math.round(minutesFromMidnight)));
  const hrs = Math.floor(clampedMins / 60);
  const mins = clampedMins % 60;
  return new Date(y, (m || 1) - 1, d || 1, hrs, mins, 0, 0);
}

export type SlotWindowStatus = 'upcoming' | 'active' | 'missed';

export function evaluateSlotTimeWindow(
  dateIso: string,
  startMinutes: number,
  endMinutes: number,
  now: Date = new Date(),
): {
  status: SlotWindowStatus;
  slotStartDateTime: Date;
  slotEndDateTime: Date;
} {
  const slotStartDateTime = buildLocalSlotDateTime(dateIso, startMinutes);
  const safeEndMins = Math.max(startMinutes + 1, endMinutes);
  const slotEndDateTime = buildLocalSlotDateTime(dateIso, safeEndMins);
  const nowMs = now.getTime();
  if (nowMs < slotStartDateTime.getTime()) {
    return { status: 'upcoming', slotStartDateTime, slotEndDateTime };
  }
  if (nowMs >= slotEndDateTime.getTime()) {
    return { status: 'missed', slotStartDateTime, slotEndDateTime };
  }
  return { status: 'active', slotStartDateTime, slotEndDateTime };
}

export function getSlotStartGuard(
  dateIso: string,
  startMinutes: number,
  endMinutes: number,
  now: Date = new Date(),
): {
  allowed: boolean;
  status: SlotWindowStatus;
  message: string | null;
} {
  const { status } = evaluateSlotTimeWindow(dateIso, startMinutes, endMinutes, now);
  if (status === 'upcoming') {
    return {
      allowed: false,
      status,
      message: `This session starts on ${formatShortDateLabel(dateIso)} at ${formatTime12h(startMinutes)}.`,
    };
  }
  if (status === 'missed') {
    return {
      allowed: false,
      status,
      message: "This session's time has already passed.",
    };
  }
  return { allowed: true, status, message: null };
}

export function formatCountdownHMS(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export interface CalendarCell {
  iso: string;
  dayNumber: number;
  inRange: boolean;
  isSunday: boolean;
}

// Monday-first grid (Mon..Sun) so Sundays stand out cleanly in the rightmost column
export function getMonthCalendarGrid(year: number, month1Based: number): (CalendarCell | null)[] {
  const firstDay = new Date(year, month1Based - 1, 1, 12, 0, 0);
  const daysInMonth = new Date(year, month1Based, 0).getDate();
  const jsStart = firstDay.getDay(); // 0=Sun..6=Sat
  const mondayOffset = jsStart === 0 ? 6 : jsStart - 1;

  const cells: (CalendarCell | null)[] = [];
  for (let i = 0; i < mondayOffset; i++) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day++) {
    const iso = `${year}-${String(month1Based).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const inRange = iso >= MIN_DATE_ISO && iso <= MAX_DATE_ISO;
    cells.push({
      iso,
      dayNumber: day,
      inRange,
      isSunday: parseIsoDate(iso).getDay() === 0,
    });
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
}

export function getWeekDatesFromIso(anchorIso: string): string[] {
  const d = parseIsoDate(anchorIso);
  const jsDay = d.getDay();
  const mondayOffset = jsDay === 0 ? 6 : jsDay - 1;
  const monday = new Date(d);
  monday.setDate(d.getDate() - mondayOffset);

  const dates: string[] = [];
  for (let i = 0; i < 7; i++) {
    const next = new Date(monday);
    next.setDate(monday.getDate() + i);
    const iso = toIsoDate(next);
    if (iso >= MIN_DATE_ISO && iso <= MAX_DATE_ISO) {
      dates.push(iso);
    }
  }
  return dates;
}

export function getSundaysInMonth(year: number, month1Based: number): string[] {
  const daysInMonth = new Date(year, month1Based, 0).getDate();
  const sundays: string[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    const iso = `${year}-${String(month1Based).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    if (iso >= MIN_DATE_ISO && iso <= MAX_DATE_ISO && isSundayIso(iso)) {
      sundays.push(iso);
    }
  }
  return sundays;
}

// --- Lifetime Indian Holidays, Festivals & Custom Exam Calendar ---

export type CalendarBadgeKind = 'national' | 'festival' | 'exam' | 'custom-holiday';

export interface CalendarBadgeEvent {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  kind: CalendarBadgeKind;
  isCustom?: boolean;
}

const FIXED_ANNUAL_HOLIDAYS: { mmdd: string; title: string; kind: 'national' | 'festival' }[] = [
  { mmdd: '01-01', title: 'New Year', kind: 'festival' },
  { mmdd: '01-14', title: 'Makar Sankranti', kind: 'festival' },
  { mmdd: '01-26', title: 'Republic Day', kind: 'national' },
  { mmdd: '08-15', title: 'Independence Day', kind: 'national' },
  { mmdd: '10-02', title: 'Gandhi Jayanti', kind: 'national' },
  { mmdd: '12-25', title: 'Christmas', kind: 'festival' },
];

const MULTI_YEAR_LUNAR_FESTIVALS: Record<string, string[]> = {
  // 2026
  '2026-02-15': ['Maha Shivaratri'],
  '2026-03-03': ['Holika Dahan'],
  '2026-03-04': ['Holi'],
  '2026-03-21': ['Eid-ul-Fitr'],
  '2026-03-27': ['Ram Navami'],
  '2026-08-28': ['Raksha Bandhan'],
  '2026-09-04': ['Janmashtami'],
  '2026-10-20': ['Dussehra'],
  '2026-11-08': ['Diwali'],
  '2026-11-11': ['Bhai Dooj'],
  '2026-11-15': ['Chhath Puja'],
  // 2027
  '2027-03-06': ['Maha Shivaratri'],
  '2027-03-21': ['Holika Dahan'],
  '2027-03-22': ['Holi'],
  '2027-04-15': ['Ram Navami'],
  '2027-08-17': ['Raksha Bandhan'],
  '2027-08-25': ['Janmashtami'],
  '2027-10-09': ['Dussehra'],
  '2027-10-29': ['Diwali'],
  '2027-10-31': ['Bhai Dooj'],
  // 2028
  '2028-02-24': ['Maha Shivaratri'],
  '2028-03-11': ['Holika Dahan'],
  '2028-03-12': ['Holi'],
  '2028-04-03': ['Ram Navami'],
  '2028-08-05': ['Raksha Bandhan'],
  '2028-08-13': ['Janmashtami'],
  '2028-09-27': ['Dussehra'],
  '2028-10-17': ['Diwali'],
  '2028-10-19': ['Bhai Dooj'],
  // 2029
  '2029-03-01': ['Holi'],
  '2029-10-16': ['Dussehra'],
  '2029-11-05': ['Diwali'],
  // 2030
  '2030-03-20': ['Holi'],
  '2030-10-06': ['Dussehra'],
  '2030-10-26': ['Diwali'],
};

export interface CustomEventLike {
  id: string;
  date: string;
  title: string;
  type: 'exam' | 'holiday';
}

export function getHolidaysForDate(
  iso: string,
  customEvents: CustomEventLike[] = [],
): CalendarBadgeEvent[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return [];
  const mmdd = iso.slice(5);
  const events: CalendarBadgeEvent[] = [];

  for (const fixed of FIXED_ANNUAL_HOLIDAYS) {
    if (fixed.mmdd === mmdd) {
      events.push({
        id: `fixed_${iso}_${fixed.title}`,
        date: iso,
        title: fixed.title,
        kind: fixed.kind,
      });
    }
  }

  const lunar = MULTI_YEAR_LUNAR_FESTIVALS[iso];
  if (lunar) {
    for (const title of lunar) {
      events.push({
        id: `lunar_${iso}_${title}`,
        date: iso,
        title,
        kind: 'festival',
      });
    }
  }

  for (const ev of customEvents) {
    if (ev.date === iso) {
      events.push({
        id: ev.id,
        date: ev.date,
        title: ev.title,
        kind: ev.type === 'exam' ? 'exam' : 'custom-holiday',
        isCustom: true,
      });
    }
  }

  return events;
}

export function getHolidaysInMonth(
  year: number,
  month1Based: number,
  customEvents: CustomEventLike[] = [],
): CalendarBadgeEvent[] {
  const daysInMonth = new Date(year, month1Based, 0).getDate();
  const list: CalendarBadgeEvent[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    const iso = `${year}-${String(month1Based).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    list.push(...getHolidaysForDate(iso, customEvents));
  }
  return list;
}

export function getUpcomingHolidays(
  fromIso: string,
  customEvents: CustomEventLike[] = [],
  limit = 8,
): CalendarBadgeEvent[] {
  const startYear = Math.max(MIN_YEAR, Number(fromIso.slice(0, 4)) || MIN_YEAR);
  const endYear = Math.min(MAX_YEAR, startYear + 2);
  const candidates: CalendarBadgeEvent[] = [];

  for (let yr = startYear; yr <= endYear; yr++) {
    for (const fixed of FIXED_ANNUAL_HOLIDAYS) {
      const iso = `${yr}-${fixed.mmdd}`;
      if (iso >= fromIso && iso <= MAX_DATE_ISO) {
        candidates.push({
          id: `fixed_${iso}_${fixed.title}`,
          date: iso,
          title: fixed.title,
          kind: fixed.kind,
        });
      }
    }
  }

  for (const [iso, titles] of Object.entries(MULTI_YEAR_LUNAR_FESTIVALS)) {
    if (iso >= fromIso && iso <= MAX_DATE_ISO) {
      for (const title of titles) {
        candidates.push({
          id: `lunar_${iso}_${title}`,
          date: iso,
          title,
          kind: 'festival',
        });
      }
    }
  }

  for (const ev of customEvents) {
    if (ev.date >= fromIso && ev.date <= MAX_DATE_ISO) {
      candidates.push({
        id: ev.id,
        date: ev.date,
        title: ev.title,
        kind: ev.type === 'exam' ? 'exam' : 'custom-holiday',
        isCustom: true,
      });
    }
  }

  return candidates.sort((a, b) => a.date.localeCompare(b.date)).slice(0, limit);
}
