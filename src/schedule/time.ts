/**
 * Час у Europe/Kyiv. Усі розрахунки графіка — у київському «настінному» часі.
 * Зсув береться з Intl (база часових поясів ОС, оновлюється разом із системою).
 * Якщо Intl не підтримує часовий пояс — запасне правило ЄС (EET/EEST).
 */

export const KYIV_TZ = 'Europe/Kyiv';
export const MINUTES_PER_DAY = 24 * 60;

let formatter: Intl.DateTimeFormat | null | undefined;

function getFormatter(): Intl.DateTimeFormat | null {
  if (formatter !== undefined) return formatter;
  for (const timeZone of [KYIV_TZ, 'Europe/Kiev']) {
    try {
      formatter = new Intl.DateTimeFormat('en-US', {
        timeZone,
        hourCycle: 'h23',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      return formatter;
    } catch {
      // спробуємо наступну назву
    }
  }
  formatter = null;
  return formatter;
}

/** Для тестів: примусово використати запасне правило. */
export function __setIntlEnabled(enabled: boolean): void {
  formatter = enabled ? undefined : null;
}

/** Остання неділя місяця (UTC), 01:00 UTC — момент переходу за правилом ЄС. */
function lastSundayUtc(year: number, month: number): number {
  const lastDay = new Date(Date.UTC(year, month + 1, 0));
  const day = lastDay.getUTCDate() - lastDay.getUTCDay();
  return Date.UTC(year, month, day, 1);
}

function fallbackOffsetMinutes(ms: number): number {
  const year = new Date(ms).getUTCFullYear();
  const summer = ms >= lastSundayUtc(year, 2) && ms < lastSundayUtc(year, 9);
  return summer ? 180 : 120;
}

/** Зсув Києва від UTC у хвилинах для моменту часу (120 взимку, 180 влітку). */
export function kyivOffsetMinutes(instant: Date | number): number {
  const ms = typeof instant === 'number' ? instant : instant.getTime();
  const f = getFormatter();
  if (!f) return fallbackOffsetMinutes(ms);
  const parts: Record<string, number> = {};
  for (const p of f.formatToParts(new Date(ms))) {
    if (p.type !== 'literal') parts[p.type] = Number(p.value);
  }
  const wallAsUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour % 24, parts.minute, parts.second);
  const secondsMs = Math.floor(ms / 1000) * 1000;
  return Math.round((wallAsUtc - secondsMs) / 60000);
}

export interface KyivWallTime {
  /** YYYY-MM-DD */
  date: string;
  /** Хвилини від початку доби (0..1439). */
  minutes: number;
}

/** Момент часу → київська дата й хвилини від півночі. */
export function toKyiv(instant: Date | number): KyivWallTime {
  const ms = typeof instant === 'number' ? instant : instant.getTime();
  const shifted = new Date(ms + kyivOffsetMinutes(ms) * 60000);
  return {
    date: formatDate(shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, shifted.getUTCDate()),
    minutes: shifted.getUTCHours() * 60 + shifted.getUTCMinutes(),
  };
}

/** Київська дата для unix-секунд. */
export function kyivDateFromUnix(seconds: number): string {
  return toKyiv(seconds * 1000).date;
}

/**
 * Київська дата + хвилини від півночі (0..1440, 1440 = «24:00») → момент часу.
 * Неіснуючий час (весняний перехід) зсувається вперед; неоднозначний (осінній) — перше входження.
 */
export function fromKyiv(date: string, minutes: number): Date {
  const { year, month, day } = parseDate(date);
  const wallAsUtc = Date.UTC(year, month - 1, day) + minutes * 60000;
  const before = kyivOffsetMinutes(wallAsUtc - 12 * 3600000);
  const after = kyivOffsetMinutes(wallAsUtc + 12 * 3600000);
  const valid = [before, after]
    .map((offset) => ({ offset, ms: wallAsUtc - offset * 60000 }))
    .filter(({ offset, ms }) => kyivOffsetMinutes(ms) === offset)
    .map(({ ms }) => ms);
  // Неоднозначний час → перше входження; неіснуючий («дірка») → зі зсувом до переходу, тобто вперед.
  return new Date(valid.length > 0 ? Math.min(...valid) : wallAsUtc - before * 60000);
}

export function parseDate(date: string): { year: number; month: number; day: number } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) throw new RangeError(`Invalid date: ${date}`);
  return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
}

export function isValidDate(date: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() + 1 === Number(m[2]) && d.getUTCDate() === Number(m[3]);
}

export function formatDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Календарна арифметика без часових поясів. */
export function addDays(date: string, days: number): string {
  const { year, month, day } = parseDate(date);
  const d = new Date(Date.UTC(year, month - 1, day + days));
  return formatDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

/** ISO-день тижня: 1 = понеділок … 7 = неділя. */
export function isoWeekday(date: string): number {
  const { year, month, day } = parseDate(date);
  const wd = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return wd === 0 ? 7 : wd;
}

/** "HH:mm" → хвилини (0..1440). Приймає "24:00". Некоректне → NaN. */
export function parseTime(time: string): number {
  const m = /^(\d{2}):(\d{2})$/.exec(time);
  if (!m) return NaN;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (min > 59 || h > 24 || (h === 24 && min !== 0)) return NaN;
  return h * 60 + min;
}

/** Хвилини (0..1440) → "HH:mm"; 1440 → "24:00". */
export function formatTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Тривалість доби в хвилинах з урахуванням переходу (23 / 24 / 25 год). */
export function kyivDayLengthMinutes(date: string): number {
  return Math.round((fromKyiv(addDays(date, 1), 0).getTime() - fromKyiv(date, 0).getTime()) / 60000);
}
