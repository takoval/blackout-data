import { fail, ok, type Result } from './errors';
import type { GroupSchedule, RegionSchedule } from './types';

/** Черги з актуальним графіком; якщо таких немає — усі (напр., лише тижневий шаблон). */
export function listGroups(region: RegionSchedule): string[] {
  const all = Object.keys(region.groups);
  const withDays = all.filter((g) => region.groups[g].days.length > 0);
  return withDays.length > 0 ? withDays : all;
}

/** Графік однієї черги з графіка області (SPEC §2.4 GroupSchedule). */
export function toGroupSchedule(region: RegionSchedule, group: string): Result<GroupSchedule> {
  const data = region.groups[group];
  if (!data) return fail('groupNotFound', `черги ${group} немає в ${region.regionId}`);
  return ok({
    regionId: region.regionId,
    group,
    days: data.days,
    ...(data.weeklyPreset ? { weeklyPreset: data.weeklyPreset } : {}),
    source: region.source,
    sourceUpdatedAt: region.sourceUpdatedAt,
    fetchedAt: region.fetchedAt,
  });
}
