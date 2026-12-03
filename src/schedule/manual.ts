import { halvesToSlots, HALVES_PER_DAY, type HalfState } from './halfHours';
import { addDays, isoWeekday } from './time';
import type { DaySchedule, WeekdaySchedule } from './types';

/** SPEC §2.3: ручний режим — тижневий шаблон і/або окремі дні. */
export interface ManualSchedule {
  /** Ключ — день тижня 1..7. */
  weekly: Partial<Record<number, HalfState[]>>;
  /** Ключ — YYYY-MM-DD. Має пріоритет над тижневим шаблоном. */
  days: Record<string, HalfState[]>;
}

export const EMPTY_MANUAL: ManualSchedule = { weekly: {}, days: {} };

export function emptyHalves(): HalfState[] {
  return Array.from({ length: HALVES_PER_DAY }, () => 'on');
}

/** Тап по клітинці: є → немає → можливо → є. */
export function cycleHalf(state: HalfState): HalfState {
  return state === 'on' ? 'off' : state === 'off' ? 'maybe' : 'on';
}

export function toggleHalf(halves: readonly HalfState[], index: number): HalfState[] {
  return halves.map((h, i) => (i === index ? cycleHalf(h) : h));
}

export function manualHalvesFor(manual: ManualSchedule, date: string): HalfState[] | undefined {
  return manual.days[date] ?? manual.weekly[isoWeekday(date)];
}

export function manualDay(manual: ManualSchedule, date: string): DaySchedule | undefined {
  const halves = manualHalvesFor(manual, date);
  return halves ? { date, slots: halvesToSlots(halves) } : undefined;
}

export function manualWeekly(manual: ManualSchedule): WeekdaySchedule[] {
  return [1, 2, 3, 4, 5, 6, 7]
    .filter((wd) => manual.weekly[wd])
    .map((weekday) => ({ weekday, slots: halvesToSlots(manual.weekly[weekday]!) }));
}

export function hasManual(manual: ManualSchedule): boolean {
  return Object.keys(manual.weekly).length > 0 || Object.keys(manual.days).length > 0;
}

/** Прибирає окремі дні, старші за вчора. */
export function pruneManualDays(manual: ManualSchedule, today: string): ManualSchedule {
  const keepFrom = addDays(today, -1);
  const days = Object.fromEntries(Object.entries(manual.days).filter(([date]) => date >= keepFrom));
  return { ...manual, days };
}
