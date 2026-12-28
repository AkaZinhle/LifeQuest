/**
 * Habit schedule helpers.
 *
 * Schedules are stored in Habit.recurrenceRule as iCal-like strings:
 *   Every day        → FREQ=DAILY
 *   Every few days   → FREQ=DAILY;INTERVAL=N
 *   On specific days → FREQ=WEEKLY;BYDAY=MO,WE,FR
 *   Times a week     → FREQ=WEEKLY;TIMES=N
 *   Times a month    → FREQ=MONTHLY;TIMES=N
 * An optional `;REMINDER=HH:MM` suffix is ignored here.
 */

export type ScheduleType = 'daily' | 'specific' | 'weekly' | 'monthly' | 'interval';

export interface HabitSchedule {
  type: ScheduleType;
  /** Weekday numbers for 'specific': 0 = Sun … 6 = Sat. */
  days: number[];
  weeklyTimes: number;
  monthlyTimes: number;
  interval: number;
}

export const DEFAULT_SCHEDULE: HabitSchedule = {
  type: 'daily',
  days: [1, 2, 3, 4, 5],
  weeklyTimes: 3,
  monthlyTimes: 4,
  interval: 2,
};

/** Index = weekday number (0 = Sun … 6 = Sat). */
export const DAY_CODES   = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
export const DAY_NAMES   = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const ALL_DAYS     = [0, 1, 2, 3, 4, 5, 6];
const WEEKDAYS     = [1, 2, 3, 4, 5];
const WEEKEND_DAYS = [0, 6];

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(n)));
}

function sameDays(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  const sa = [...a].sort();
  const sb = [...b].sort();
  return sa.every((v, i) => v === sb[i]);
}

function parseDateStr(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

// ─── Parse ───────────────────────────────────────────────────────────────────
export function parseSchedule(rule: string): HabitSchedule {
  const tokens: Record<string, string> = {};
  for (const part of (rule || '').split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    tokens[part.slice(0, eq).trim().toUpperCase()] = part.slice(eq + 1).trim();
  }

  const freq = (tokens.FREQ || 'DAILY').toUpperCase();

  if (freq === 'DAILY') {
    const iv = parseInt(tokens.INTERVAL ?? '', 10);
    if (iv > 1) return { ...DEFAULT_SCHEDULE, type: 'interval', interval: clamp(iv, 2, 30) };
    return { ...DEFAULT_SCHEDULE, type: 'daily' };
  }

  if (freq === 'WEEKLY') {
    if (tokens.BYDAY) {
      const days = tokens.BYDAY
        .split(',')
        .map((c) => DAY_CODES.indexOf(c.trim().toUpperCase()))
        .filter((n) => n >= 0);
      if (days.length > 0) {
        return { ...DEFAULT_SCHEDULE, type: 'specific', days: Array.from(new Set(days)).sort() };
      }
    }
    const times = parseInt(tokens.TIMES ?? '', 10);
    // Legacy plain "FREQ=WEEKLY" means once a week.
    return { ...DEFAULT_SCHEDULE, type: 'weekly', weeklyTimes: times > 0 ? clamp(times, 1, 7) : 1 };
  }

  if (freq === 'MONTHLY') {
    const times = parseInt(tokens.TIMES ?? '', 10);
    return { ...DEFAULT_SCHEDULE, type: 'monthly', monthlyTimes: times > 0 ? clamp(times, 1, 31) : 4 };
  }

  return { ...DEFAULT_SCHEDULE, type: 'daily' };
}

// ─── Build ───────────────────────────────────────────────────────────────────
export function buildSchedule(s: HabitSchedule): string {
  switch (s.type) {
    case 'interval':
      return `FREQ=DAILY;INTERVAL=${clamp(s.interval, 2, 30)}`;
    case 'specific': {
      const days = s.days.length > 0 ? s.days : WEEKDAYS;
      return `FREQ=WEEKLY;BYDAY=${[...days].sort().map((d) => DAY_CODES[d]).join(',')}`;
    }
    case 'weekly':
      return `FREQ=WEEKLY;TIMES=${clamp(s.weeklyTimes, 1, 7)}`;
    case 'monthly':
      return `FREQ=MONTHLY;TIMES=${clamp(s.monthlyTimes, 1, 31)}`;
    case 'daily':
    default:
      return 'FREQ=DAILY';
  }
}

// ─── Describe ────────────────────────────────────────────────────────────────
export function scheduleTypeLabel(type: ScheduleType): string {
  switch (type) {
    case 'specific': return 'On specific days';
    case 'weekly':   return 'Times a week';
    case 'monthly':  return 'Times a month';
    case 'interval': return 'Every few days';
    case 'daily':
    default:         return 'Every day';
  }
}

export function scheduleSummary(s: HabitSchedule): string {
  switch (s.type) {
    case 'specific': {
      const days = [...s.days].sort();
      if (sameDays(days, ALL_DAYS)) return 'Every day';
      if (sameDays(days, WEEKDAYS)) return 'Weekdays';
      if (sameDays(days, WEEKEND_DAYS)) return 'Weekends';
      if (days.length === 0) return 'No days picked';
      return days.map((d) => DAY_NAMES[d]).join(', ');
    }
    case 'weekly':
      return `${clamp(s.weeklyTimes, 1, 7)} ${clamp(s.weeklyTimes, 1, 7) === 1 ? 'time' : 'times'} a week`;
    case 'monthly':
      return `${clamp(s.monthlyTimes, 1, 31)} ${clamp(s.monthlyTimes, 1, 31) === 1 ? 'time' : 'times'} a month`;
    case 'interval':
      return `Every ${clamp(s.interval, 2, 30)} days`;
    case 'daily':
    default:
      return 'Every day';
  }
}

/** Human-readable schedule for an RRULE string. Returns 'Every day' for empty rules. */
export function describeSchedule(rule: string): string {
  if (!rule) return 'Every day';
  return scheduleSummary(parseSchedule(rule));
}

// ─── Day matching ────────────────────────────────────────────────────────────
/** True when the habit can be done on this YYYY-MM-DD date. */
export function isScheduledOn(dateStr: string, rule: string): boolean {
  const s = parseSchedule(rule);
  if (s.type === 'daily') return true;
  if (s.type === 'interval') {
    const dt = parseDateStr(dateStr);
    const dayNum = Math.floor(Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate()) / 86400000);
    const n = clamp(s.interval, 2, 30);
    return ((dayNum % n) + n) % n === 0;
  }
  if (s.type === 'specific') {
    return s.days.includes(parseDateStr(dateStr).getDay());
  }
  // Weekly/monthly counts are flexible: any day can count toward the total.
  return true;
}

/**
 * Flags days that are "bridged": the day was scheduled, has no log, and sits
 * between two completed days. Days that are not between completed days are
 * left false, so they stay blank like a skipped day.
 */
export function bridgeMissedDays(dates: string[], completed: boolean[], rule: string): boolean[] {
  const result = dates.map(() => false);
  if (!rule) return result;

  for (let i = 1; i < dates.length - 1; i++) {
    if (!completed[i] && completed[i - 1] && completed[i + 1] && isScheduledOn(dates[i], rule)) {
      result[i] = true;
    }
  }
  return result;
}
