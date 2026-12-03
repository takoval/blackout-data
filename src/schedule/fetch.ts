import type { Result, ScheduleError } from './errors';
import { parseMirrorJson } from './mirror';
import { parseCommunityJson } from './parsers/community';
import type { Region } from './regions';
import { ALLOWED_HOSTS, sourceUrls, type SourceUrl } from './sources';
import type { RegionSchedule } from './types';

export type FetchLike = (
  url: string,
  init?: { signal?: AbortSignal },
) => Promise<{
  ok: boolean;
  status: number;
  text: () => Promise<string>;
}>;

export interface LoadOptions {
  fetch?: FetchLike;
  now?: () => Date;
  timeoutMs?: number;
  /** Для тестів / дзеркала: власний список URL. */
  urls?: SourceUrl[];
}

export type LoadResult = { ok: true; value: RegionSchedule; url: string } | { ok: false; errors: ScheduleError[] };

export const DEFAULT_TIMEOUT_MS = 15000;

function isAllowed(url: string): boolean {
  const m = /^https:\/\/([^/]+)\//.exec(url);
  return !!m && (ALLOWED_HOSTS as readonly string[]).includes(m[1]);
}

async function fetchText(fetchImpl: FetchLike, url: string, timeoutMs: number): Promise<string | ScheduleError> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<ScheduleError>((resolve) => {
    timer = setTimeout(() => {
      controller?.abort();
      resolve({ kind: 'timeout', message: `понад ${timeoutMs} мс`, url });
    }, timeoutMs);
  });
  const request = (async (): Promise<string | ScheduleError> => {
    try {
      const res = await fetchImpl(url, controller ? { signal: controller.signal } : undefined);
      if (!res.ok) return { kind: 'http', message: `HTTP ${res.status}`, url };
      return await res.text();
    } catch (e) {
      return { kind: 'network', message: e instanceof Error ? e.message : String(e), url };
    }
  })();
  try {
    return await Promise.race([request, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Пробує джерела по черзі; перший успішний і валідний результат перемагає. */
export async function loadRegionSchedule(region: Region, options: LoadOptions = {}): Promise<LoadResult> {
  const fetchImpl = options.fetch ?? (globalThis.fetch as unknown as FetchLike);
  const now = options.now ?? (() => new Date());
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const errors: ScheduleError[] = [];

  for (const { url, source } of options.urls ?? sourceUrls(region)) {
    if (!isAllowed(url)) {
      errors.push({ kind: 'network', message: 'хост не дозволений', url });
      continue;
    }
    const text = await fetchText(fetchImpl, url, timeoutMs);
    if (typeof text !== 'string') {
      errors.push(text);
      continue;
    }
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      errors.push({ kind: 'invalidJson', message: 'не JSON', url });
      continue;
    }
    const fetchedAt = now().toISOString();
    const parsed: Result<RegionSchedule> =
      source === 'mirror'
        ? parseMirrorJson(json, { regionId: region.id, fetchedAt })
        : parseCommunityJson(json, { regionId: region.id, format: region.format, source, fetchedAt });
    if (parsed.ok) return { ok: true, value: parsed.value, url };
    errors.push({ ...parsed.error, url });
  }
  return { ok: false, errors };
}
