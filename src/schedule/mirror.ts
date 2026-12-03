import { fail, ok, type Result } from './errors';
import { isRecord } from './parsers/hourly';
import type { DaySchedule, GroupData, OutageSlot, RegionSchedule, WeekdaySchedule } from './types';
import { validateRegion } from './validate';

/**
 * Формат власного дзеркала (SPEC §2.2, етап 7): нормалізований RegionSchedule + метадані.
 * Дзеркало будує scripts/mirror/build.ts тим самим кодом парсерів, що й програма,
 * тож якщо джерело змінить формат, достатньо оновити скрипт, а не програму.
 */
export const MIRROR_SCHEMA = 'blackout-mirror';
export const MIRROR_SCHEMA_MAJOR = 1;

export interface MirrorFile {
  schema: typeof MIRROR_SCHEMA;
  schemaVersion: string;
  regionId: string;
  /** Коли дзеркало востаннє успішно отримало дані (ISO). */
  mirroredAt: string;
  /** Звідки взято (для діагностики). */
  upstreamUrl: string;
  sourceUpdatedAt: string;
  attention?: string;
  groups: Record<string, GroupData>;
}

export function toMirrorFile(region: RegionSchedule, meta: { mirroredAt: string; upstreamUrl: string }): MirrorFile {
  return {
    schema: MIRROR_SCHEMA,
    schemaVersion: `${MIRROR_SCHEMA_MAJOR}.0`,
    regionId: region.regionId,
    mirroredAt: meta.mirroredAt,
    upstreamUrl: meta.upstreamUrl,
    sourceUpdatedAt: region.sourceUpdatedAt,
    ...(region.attention ? { attention: region.attention } : {}),
    groups: region.groups,
  };
}

function readSlots(value: unknown): OutageSlot[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const slots: OutageSlot[] = [];
  for (const s of value) {
    if (!isRecord(s) || typeof s.start !== 'string' || typeof s.end !== 'string') return undefined;
    if (s.type !== 'off' && s.type !== 'maybe') return undefined;
    slots.push({ start: s.start, end: s.end, type: s.type });
  }
  return slots;
}

function readGroup(value: unknown): GroupData | undefined {
  if (!isRecord(value) || !Array.isArray(value.days)) return undefined;
  const days: DaySchedule[] = [];
  for (const d of value.days) {
    if (!isRecord(d) || typeof d.date !== 'string') return undefined;
    const slots = readSlots(d.slots);
    if (!slots) return undefined;
    days.push({ date: d.date, slots });
  }
  const group: GroupData = { days };
  if (value.weeklyPreset !== undefined) {
    if (!Array.isArray(value.weeklyPreset)) return undefined;
    const preset: WeekdaySchedule[] = [];
    for (const w of value.weeklyPreset) {
      if (!isRecord(w) || typeof w.weekday !== 'number') return undefined;
      const slots = readSlots(w.slots);
      if (!slots) return undefined;
      preset.push({ weekday: w.weekday, slots });
    }
    group.weeklyPreset = preset;
  }
  return group;
}

/** Розбирає й валідує файл дзеркала. Будь-яка невідповідність → типова помилка. */
export function parseMirrorJson(
  json: unknown,
  options: { regionId: string; fetchedAt: string },
): Result<RegionSchedule> {
  if (!isRecord(json) || json.schema !== MIRROR_SCHEMA) return fail('unknownFormat', 'не файл дзеркала');
  const version = typeof json.schemaVersion === 'string' ? json.schemaVersion : '';
  if (Number(version.split('.')[0]) !== MIRROR_SCHEMA_MAJOR) {
    return fail('unsupportedSchema', `schemaVersion ${version || '—'}`);
  }
  if (json.regionId !== options.regionId) return fail('invalidData', `інша область: ${String(json.regionId)}`);
  if (typeof json.sourceUpdatedAt !== 'string') return fail('unknownFormat', 'немає sourceUpdatedAt');
  if (!isRecord(json.groups)) return fail('unknownFormat', 'немає groups');

  const groups: Record<string, GroupData> = {};
  for (const [name, value] of Object.entries(json.groups)) {
    const group = readGroup(value);
    if (!group) return fail('unknownFormat', `groups[${name}]: некоректна структура`);
    groups[name] = group;
  }

  const region: RegionSchedule = {
    regionId: options.regionId,
    groups,
    source: 'mirror',
    sourceUpdatedAt: json.sourceUpdatedAt,
    fetchedAt: options.fetchedAt,
    ...(typeof json.attention === 'string' && json.attention ? { attention: json.attention } : {}),
  };
  const valid = validateRegion(region);
  return valid.ok ? ok(region) : valid;
}
