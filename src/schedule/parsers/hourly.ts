import { fail, ok, type Result } from '../errors';
import { halvesToSlots, type HalfState } from '../halfHours';
import type { OutageSlot } from '../types';

/**
 * Погодинний формат спільнотних JSON: ключі "1".."24" (1 = 00:00–01:00), значення:
 * yes — світло є; no — немає; maybe — можливе відключення;
 * first / second — немає перші / другі 30 хв; mfirst / msecond — можливо немає перші / другі 30 хв.
 */
const HOUR_VALUES: Record<string, [HalfState, HalfState]> = {
  yes: ['on', 'on'],
  no: ['off', 'off'],
  maybe: ['maybe', 'maybe'],
  first: ['off', 'on'],
  second: ['on', 'off'],
  mfirst: ['maybe', 'on'],
  msecond: ['on', 'maybe'],
};

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseHourly(value: unknown, where: string): Result<OutageSlot[]> {
  if (!isRecord(value)) return fail('unknownFormat', `${where}: очікувався обʼєкт годин`);
  const halves: HalfState[] = [];
  for (let hour = 1; hour <= 24; hour++) {
    const code = value[String(hour)];
    if (code === undefined) return fail('invalidData', `${where}: немає години ${hour}`);
    if (typeof code !== 'string' || !(code in HOUR_VALUES)) {
      return fail('unknownValue', `${where}[${hour}]: невідоме значення ${JSON.stringify(code)}`);
    }
    halves.push(...HOUR_VALUES[code]);
  }
  return ok(halvesToSlots(halves));
}

/** "GPV1.1" → "1.1". Інші ключі → undefined. */
export function groupFromKey(key: string): string | undefined {
  const m = /^GPV(\d+\.\d+)$/.exec(key);
  return m ? m[1] : undefined;
}

/** Порівняння черг "1.2" < "2.1" < "10.1". */
export function compareGroups(a: string, b: string): number {
  const [a1, a2] = a.split('.').map(Number);
  const [b1, b2] = b.split('.').map(Number);
  return a1 - b1 || a2 - b2;
}
