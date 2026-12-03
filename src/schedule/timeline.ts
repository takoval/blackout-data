import { addDays, fromKyiv, parseTime, toKyiv } from './time';
import type { DaySchedule, SlotType } from './types';

/** Інтервал відключення в абсолютному часі (мс). */
export interface Interval {
  start: number;
  end: number;
  type: SlotType;
}

export function dayToIntervals(day: DaySchedule): Interval[] {
  return day.slots.map((slot) => ({
    start: fromKyiv(day.date, parseTime(slot.start)).getTime(),
    end: fromKyiv(day.date, parseTime(slot.end)).getTime(),
    type: slot.type,
  }));
}

/** Інтервали всіх днів, відсортовані; сусідні однакового типу зливаються (напр., через північ). */
export function daysToIntervals(days: readonly DaySchedule[]): Interval[] {
  const all = days.flatMap(dayToIntervals).sort((a, b) => a.start - b.start);
  const merged: Interval[] = [];
  for (const it of all) {
    const last = merged.at(-1);
    if (last && last.type === it.type && it.start <= last.end) last.end = Math.max(last.end, it.end);
    else merged.push({ ...it });
  }
  return merged;
}

/** Кінець безперервного покриття даними, починаючи з дня `now`. undefined — на сьогодні даних немає. */
export function coveredUntil(days: readonly DaySchedule[], now: number): number | undefined {
  const dates = new Set(days.map((d) => d.date));
  let date = toKyiv(now).date;
  if (!dates.has(date)) return undefined;
  while (dates.has(addDays(date, 1))) date = addDays(date, 1);
  return fromKyiv(addDays(date, 1), 0).getTime();
}

export type PowerState = 'on' | SlotType | 'unknown';

export interface PowerStatus {
  state: PowerState;
  /** Коли стан зміниться (якщо відомо в межах даних). */
  until?: number;
  /** Наступне (або поточне) відключення 'off'. */
  nextOff?: Interval;
}

export function powerStatusAt(days: readonly DaySchedule[], now: number): PowerStatus {
  const covered = coveredUntil(days, now);
  if (covered === undefined) return { state: 'unknown' };
  const intervals = daysToIntervals(days).filter((i) => i.end > now);
  const nextOff = intervals.find((i) => i.type === 'off');
  const current = intervals.find((i) => i.start <= now && now < i.end);
  if (current) {
    // До кінця поточного стану: якщо одразу після «можливо» йде «немає» тощо — це інший стан.
    return { state: current.type, until: Math.min(current.end, covered), ...(nextOff ? { nextOff } : {}) };
  }
  const next = intervals.find((i) => i.start > now && i.start < covered);
  return { state: 'on', until: next ? next.start : covered, ...(nextOff ? { nextOff } : {}) };
}

/**
 * Вікна «світло є» (без off; maybe вважаємо можливою відсутністю — не рахуємо як «є»)
 * від `from` до `to`. Для «встигне зарядитися» (етап 5).
 */
export function powerOnWindows(
  days: readonly DaySchedule[],
  from: number,
  to: number,
): { start: number; end: number }[] {
  const outages = daysToIntervals(days).filter((i) => i.end > from && i.start < to);
  const windows: { start: number; end: number }[] = [];
  let cursor = from;
  for (const o of outages) {
    if (o.start > cursor) windows.push({ start: cursor, end: Math.min(o.start, to) });
    cursor = Math.max(cursor, o.end);
  }
  if (cursor < to) windows.push({ start: cursor, end: to });
  return windows;
}

export interface OutageWindow {
  /** Наступне або поточне відключення 'off'. */
  outage: Interval;
  currentlyOff: boolean;
  /** Години зі світлом від `now` до початку відключення (без «можливо»). */
  chargeWindowHours: number;
  /** Години відключення від max(now, start) до кінця. */
  outageHours: number;
  /** Кінець відомий (не обрізаний межею даних). */
  endKnown: boolean;
}

const HOUR_MS = 3600000;

export function nextOutageWindow(days: readonly DaySchedule[], now: number): OutageWindow | undefined {
  const covered = coveredUntil(days, now);
  if (covered === undefined) return undefined;
  const outage = daysToIntervals(days).find((i) => i.type === 'off' && i.end > now);
  if (!outage) return undefined;
  const currentlyOff = outage.start <= now;
  const chargeWindowHours = currentlyOff
    ? 0
    : powerOnWindows(days, now, outage.start).reduce((sum, w) => sum + (w.end - w.start), 0) / HOUR_MS;
  return {
    outage,
    currentlyOff,
    chargeWindowHours,
    outageHours: (outage.end - Math.max(now, outage.start)) / HOUR_MS,
    endKnown: outage.end < covered,
  };
}
