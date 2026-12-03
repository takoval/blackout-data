/** SPEC §2.5: попередження, якщо дані старші за 3 години. */
export const STALE_AFTER_MS = 3 * 60 * 60 * 1000;

export function isStale(sourceUpdatedAt: string, now: Date | number = Date.now()): boolean {
  const updated = Date.parse(sourceUpdatedAt);
  if (Number.isNaN(updated)) return true;
  const nowMs = typeof now === 'number' ? now : now.getTime();
  return nowMs - updated > STALE_AFTER_MS;
}
