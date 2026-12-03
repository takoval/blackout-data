export type ScheduleErrorKind =
  | 'network'
  | 'timeout'
  | 'http'
  | 'invalidJson'
  | 'unknownFormat'
  | 'unsupportedSchema'
  | 'unknownValue'
  | 'invalidData'
  | 'groupNotFound'
  | 'regionNotFound';

export interface ScheduleError {
  kind: ScheduleErrorKind;
  message: string;
  /** URL джерела, якщо помилка стосується завантаження. */
  url?: string;
}

export type Result<T, E = ScheduleError> = { ok: true; value: T } | { ok: false; error: E };

export function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

export function fail(kind: ScheduleErrorKind, message: string, url?: string): Result<never> {
  return { ok: false, error: url ? { kind, message, url } : { kind, message } };
}
