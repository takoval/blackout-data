import { fail, ok, type Result } from './errors';
import { isValidDate, parseTime } from './time';
import type { DaySchedule, GroupData, OutageSlot, RegionSchedule, WeekdaySchedule } from './types';

function validateSlots(slots: readonly OutageSlot[], where: string): Result<true> {
  let prevEnd = 0;
  for (const [i, slot] of slots.entries()) {
    const start = parseTime(slot.start);
    const end = parseTime(slot.end);
    if (Number.isNaN(start) || Number.isNaN(end)) return fail('invalidData', `${where}[${i}]: некоректний час`);
    if (start === 1440) return fail('invalidData', `${where}[${i}]: початок 24:00`);
    if (end <= start) return fail('invalidData', `${where}[${i}]: кінець не пізніше за початок`);
    if (start < prevEnd) return fail('invalidData', `${where}[${i}]: інтервали перетинаються або не впорядковані`);
    if (slot.type !== 'off' && slot.type !== 'maybe') return fail('invalidData', `${where}[${i}]: невідомий тип`);
    prevEnd = end;
  }
  return ok(true);
}

export function validateDay(day: DaySchedule, where = 'day'): Result<true> {
  if (!isValidDate(day.date)) return fail('invalidData', `${where}: некоректна дата ${day.date}`);
  return validateSlots(day.slots, `${where}.slots`);
}

export function validateWeekday(day: WeekdaySchedule, where = 'weekday'): Result<true> {
  if (!Number.isInteger(day.weekday) || day.weekday < 1 || day.weekday > 7) {
    return fail('invalidData', `${where}: некоректний день тижня`);
  }
  return validateSlots(day.slots, `${where}.slots`);
}

export function validateGroup(group: GroupData, where = 'group'): Result<true> {
  const dates = new Set<string>();
  for (const [i, day] of group.days.entries()) {
    const r = validateDay(day, `${where}.days[${i}]`);
    if (!r.ok) return r;
    if (dates.has(day.date)) return fail('invalidData', `${where}: дата ${day.date} повторюється`);
    dates.add(day.date);
  }
  for (const [i, day] of (group.weeklyPreset ?? []).entries()) {
    const r = validateWeekday(day, `${where}.weeklyPreset[${i}]`);
    if (!r.ok) return r;
  }
  return ok(true);
}

export function validateRegion(region: RegionSchedule): Result<true> {
  if (Object.keys(region.groups).length === 0) return fail('invalidData', 'немає жодної черги');
  if (Number.isNaN(Date.parse(region.sourceUpdatedAt))) return fail('invalidData', 'некоректний час оновлення');
  for (const [name, group] of Object.entries(region.groups)) {
    const r = validateGroup(group, `groups[${name}]`);
    if (!r.ok) return r;
  }
  return ok(true);
}
