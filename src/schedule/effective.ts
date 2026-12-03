import { manualDay, manualWeekly, type ManualSchedule } from './manual';
import { addDays, toKyiv } from './time';
import type { DaySchedule, RegionSchedule, ScheduleSource, WeekdaySchedule } from './types';

export type ScheduleMode = 'auto' | 'manual';

export interface EffectiveInput {
  mode: ScheduleMode;
  region: RegionSchedule | null | undefined;
  group: string | null | undefined;
  manual: ManualSchedule;
  now: number;
  /** Скільки днів від сьогодні (включно). За замовчуванням 3 — для сповіщень на 48 год. */
  horizonDays?: number;
}

export interface EffectiveDay extends DaySchedule {
  source: ScheduleSource;
}

export interface EffectiveSchedule {
  days: EffectiveDay[];
  weekly?: WeekdaySchedule[];
  weeklySource?: ScheduleSource;
  today: string;
}

/**
 * Ланцюжок SPEC §2: дані джерела (кеш) для дати → ручний режим для дати → немає.
 * У режимі 'manual' — лише ручні дані.
 */
export function effectiveSchedule(input: EffectiveInput): EffectiveSchedule {
  const today = toKyiv(input.now).date;
  const groupData = input.mode === 'auto' && input.group ? input.region?.groups[input.group] : undefined;
  const sourceKind: ScheduleSource = input.region?.source ?? 'community';
  const days: EffectiveDay[] = [];
  for (let i = 0; i < (input.horizonDays ?? 3); i++) {
    const date = addDays(today, i);
    const fromSource = groupData?.days.find((d) => d.date === date);
    if (fromSource) {
      days.push({ ...fromSource, source: sourceKind });
      continue;
    }
    const manual = manualDay(input.manual, date);
    if (manual) days.push({ ...manual, source: 'manual' });
  }

  const manualWeek = manualWeekly(input.manual);
  if (groupData?.weeklyPreset) return { days, today, weekly: groupData.weeklyPreset, weeklySource: sourceKind };
  if (manualWeek.length > 0) return { days, today, weekly: manualWeek, weeklySource: 'manual' };
  return { days, today };
}
