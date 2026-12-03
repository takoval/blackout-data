import { fail, ok, type Result } from '../errors';
import { kyivDateFromUnix } from '../time';
import type { DaySchedule, GroupData, RegionSchedule, WeekdaySchedule } from '../types';
import { validateRegion } from '../validate';
import { compareGroups, groupFromKey, isRecord, parseHourly } from './hourly';

/**
 * Парсер спільнотних JSON (SPEC §2.1):
 * - 'dtek' — uapowerguardkit/outage-data-ua (раніше Baskerville42): fact + preset (тиждень) + meta.schemaVersion;
 * - 'oe' — yaroslav2901/OE_OUTAGE_DATA: fact, preset без даних, без schemaVersion.
 * Обидва: fact.data[<unix-секунди дати>]["GPV1.1"]["1".."24"].
 */
export type CommunityFormat = 'dtek' | 'oe';

/** Підтримувана мажорна версія схеми DTEK. */
export const SUPPORTED_SCHEMA_MAJOR = 1;

export interface ParseOptions {
  regionId: string;
  format: CommunityFormat;
  source?: 'community' | 'mirror';
  /** ISO-час завантаження. */
  fetchedAt: string;
}

export function parseCommunityJson(json: unknown, options: ParseOptions): Result<RegionSchedule> {
  if (!isRecord(json)) return fail('unknownFormat', 'корінь JSON не обʼєкт');

  if (options.format === 'dtek') {
    const meta = json.meta;
    const version = isRecord(meta) ? meta.schemaVersion : undefined;
    if (typeof version !== 'string') return fail('unknownFormat', 'немає meta.schemaVersion');
    const major = Number(version.split('.')[0]);
    if (major !== SUPPORTED_SCHEMA_MAJOR) return fail('unsupportedSchema', `schemaVersion ${version}`);
  }

  const lastUpdated = json.lastUpdated;
  if (typeof lastUpdated !== 'string' || Number.isNaN(Date.parse(lastUpdated))) {
    return fail('unknownFormat', 'немає або некоректне lastUpdated');
  }

  const fact = json.fact;
  if (!isRecord(fact) || !isRecord(fact.data)) return fail('unknownFormat', 'немає fact.data');

  const groups: Record<string, GroupData> = {};
  const dayEntries = Object.entries(fact.data)
    .map(([key, value]) => ({ unix: Number(key), value }))
    .sort((a, b) => a.unix - b.unix);

  for (const { unix, value } of dayEntries) {
    if (!Number.isFinite(unix) || unix <= 0) return fail('unknownFormat', 'ключ дня не unix-час');
    if (!isRecord(value)) return fail('unknownFormat', `fact.data[${unix}] не обʼєкт`);
    const date = kyivDateFromUnix(unix);
    for (const [key, hours] of Object.entries(value)) {
      const group = groupFromKey(key);
      if (!group) continue;
      const slots = parseHourly(hours, `fact.data[${unix}].${key}`);
      if (!slots.ok) return slots;
      const data = (groups[group] ??= { days: [] });
      const day: DaySchedule = { date, slots: slots.value };
      const existing = data.days.findIndex((d) => d.date === date);
      if (existing >= 0) data.days[existing] = day;
      else data.days.push(day);
    }
  }

  const preset = json.preset;
  if (options.format === 'dtek' && isRecord(preset) && isRecord(preset.data)) {
    for (const [key, week] of Object.entries(preset.data)) {
      const group = groupFromKey(key);
      if (!group || !isRecord(week)) continue;
      const weeklyPreset: WeekdaySchedule[] = [];
      for (let weekday = 1; weekday <= 7; weekday++) {
        const slots = parseHourly(week[String(weekday)], `preset.data.${key}[${weekday}]`);
        if (!slots.ok) return slots;
        weeklyPreset.push({ weekday, slots: slots.value });
      }
      (groups[group] ??= { days: [] }).weeklyPreset = weeklyPreset;
    }
  }

  const sorted: Record<string, GroupData> = {};
  for (const name of Object.keys(groups).sort(compareGroups)) sorted[name] = groups[name];

  const attention =
    isRecord(json.attention) && typeof json.attention.text === 'string' ? json.attention.text : undefined;

  const region: RegionSchedule = {
    regionId: options.regionId,
    groups: sorted,
    source: options.source ?? 'community',
    sourceUpdatedAt: new Date(lastUpdated).toISOString(),
    fetchedAt: options.fetchedAt,
    ...(attention ? { attention } : {}),
  };

  const valid = validateRegion(region);
  return valid.ok ? ok(region) : valid;
}
