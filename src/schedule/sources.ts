import type { CommunityFormat } from './parsers/community';
import type { Region } from './regions';
import type { ScheduleSource } from './types';

/**
 * ЄДИНЕ місце, звідки програма робить мережеві запити (CLAUDE.md).
 * Ланцюжок (SPEC §2): спільнотні JSON (raw → jsDelivr) → власне дзеркало (етап 7) → ручний режим.
 */
export interface CommunityRepo {
  owner: string;
  repo: string;
  branch: string;
  dir: string;
  /** Для «Про програму». */
  url: string;
  license: string;
}

export const COMMUNITY_REPOS: Record<CommunityFormat, CommunityRepo> = {
  // Раніше Baskerville42/outage-data-ua — GitHub переадресовує на нову адресу.
  dtek: {
    owner: 'uapowerguardkit',
    repo: 'outage-data-ua',
    branch: 'main',
    dir: 'data',
    url: 'https://github.com/uapowerguardkit/outage-data-ua',
    license: 'MIT',
  },
  // Ліцензія не вказана — перед релізом потрібен дозвіл автора (SPEC §9).
  oe: {
    owner: 'yaroslav2901',
    repo: 'OE_OUTAGE_DATA',
    branch: 'main',
    dir: 'data',
    url: 'https://github.com/yaroslav2901/OE_OUTAGE_DATA',
    license: '—',
  },
};

/**
 * Власне дзеркало (етап 7): публічний репозиторій з GitHub Actions + Pages, нормалізований формат
 * (src/schedule/mirror.ts). Як розгорнути — docs/MIRROR.md.
 */
export const MIRROR = {
  repo: 'takoval/blackout-data',
  baseUrl: 'https://takoval.github.io/blackout-data/v1/',
} as const;

export const ALLOWED_HOSTS = ['raw.githubusercontent.com', 'cdn.jsdelivr.net', 'takoval.github.io'] as const;

export interface SourceUrl {
  url: string;
  source: Exclude<ScheduleSource, 'manual'>;
}

/** Лише спільнотні адреси — їх використовує і програма, і скрипт дзеркала. */
export function communityUrls(region: Region): SourceUrl[] {
  const r = COMMUNITY_REPOS[region.format];
  const path = `${r.dir}/${region.file}.json`;
  return [
    { url: `https://raw.githubusercontent.com/${r.owner}/${r.repo}/${r.branch}/${path}`, source: 'community' },
    { url: `https://cdn.jsdelivr.net/gh/${r.owner}/${r.repo}@${r.branch}/${path}`, source: 'community' },
  ];
}

export function mirrorUrl(region: Region): SourceUrl {
  return { url: `${MIRROR.baseUrl}${region.id}.json`, source: 'mirror' };
}

/** Повний ланцюжок для програми: raw → jsDelivr → дзеркало. */
export function sourceUrls(region: Region): SourceUrl[] {
  return [...communityUrls(region), mirrorUrl(region)];
}
