/**
 * Будує власне дзеркало графіків (SPEC §2.2, етап 7).
 *
 *   node --import ./scripts/mirror/register.mjs scripts/mirror/build.ts <вихідна_тека>
 *
 * Для кожної області: тягне спільнотний JSON (raw → jsDelivr), розбирає тим самим парсером,
 * що й програма, і пише <out>/v1/<regionId>.json у форматі src/schedule/mirror.ts.
 * Якщо джерело недоступне чи змінило формат — лишає попередню версію з опублікованого дзеркала
 * (MIRROR_PREVIOUS_BASE), щоб дзеркало не «порожніло». Підсумок — <out>/v1/index.json.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { loadRegionSchedule } from '../../src/schedule/fetch';
import { parseMirrorJson, toMirrorFile } from '../../src/schedule/mirror';
import { REGIONS } from '../../src/schedule/regions';
import { communityUrls, MIRROR } from '../../src/schedule/sources';

type Status = { status: 'fresh' | 'kept' | 'missing'; sourceUpdatedAt?: string; errors?: string[] };

const out = join(process.argv[2] ?? 'public', 'v1');
const previousBase = process.env.MIRROR_PREVIOUS_BASE ?? MIRROR.baseUrl;
mkdirSync(out, { recursive: true });

async function previous(regionId: string): Promise<string | undefined> {
  try {
    const res = await fetch(`${previousBase}${regionId}.json`, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) return undefined;
    const text = await res.text();
    const parsed = parseMirrorJson(JSON.parse(text), { regionId, fetchedAt: new Date().toISOString() });
    return parsed.ok ? text : undefined;
  } catch {
    return undefined;
  }
}

const index: Record<string, Status> = {};
await Promise.all(
  REGIONS.map(async (region) => {
    const result = await loadRegionSchedule(region, { urls: communityUrls(region) });
    if (result.ok) {
      const file = toMirrorFile(result.value, { mirroredAt: new Date().toISOString(), upstreamUrl: result.url });
      writeFileSync(join(out, `${region.id}.json`), JSON.stringify(file));
      index[region.id] = { status: 'fresh', sourceUpdatedAt: result.value.sourceUpdatedAt };
      return;
    }
    const errors = result.errors.map((e) => `${e.kind}: ${e.message} (${e.url ?? ''})`);
    const kept = await previous(region.id);
    if (kept) writeFileSync(join(out, `${region.id}.json`), kept);
    index[region.id] = { status: kept ? 'kept' : 'missing', errors };
  }),
);

const generatedAt = new Date().toISOString();
writeFileSync(join(out, 'index.json'), JSON.stringify({ generatedAt, regions: index }, null, 2));
writeFileSync(join(out, '..', '.nojekyll'), '');

const counts = Object.values(index).reduce<Record<string, number>>((acc, s) => {
  acc[s.status] = (acc[s.status] ?? 0) + 1;
  return acc;
}, {});
console.log(generatedAt, counts);
for (const [id, s] of Object.entries(index)) if (s.errors) console.warn(id, s.status, s.errors.join(' | '));
// Падаємо, лише якщо не вийшло взагалі нічого — інакше публікуємо те, що є.
if (!Object.values(index).some((s) => s.status !== 'missing')) process.exit(1);
