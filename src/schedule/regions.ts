import type { CommunityFormat } from './parsers/community';

/**
 * Області, для яких є спільнотні дані. Назви — у src/i18n/uk.ts → regions.<id>.
 * officialUrl — сайт обленерго для дисклеймера (SPEC §2.5); перевірено 2026-12-03.
 */
export interface Region {
  id: RegionId;
  format: CommunityFormat;
  /** Імʼя файлу в data/ репозиторію джерела (без .json). */
  file: string;
  officialUrl: string;
}

export type RegionId =
  | 'kyiv'
  | 'kyiv-region'
  | 'dnipro'
  | 'odesa'
  | 'cherkasy'
  | 'chernihiv'
  | 'kharkiv'
  | 'khmelnytskyi'
  | 'lviv'
  | 'poltava'
  | 'ivano-frankivsk'
  | 'rivne'
  | 'ternopil'
  | 'zakarpattia'
  | 'zaporizhzhia'
  | 'zhytomyr';

export const REGIONS: readonly Region[] = [
  { id: 'kyiv', format: 'dtek', file: 'kyiv', officialUrl: 'https://www.dtek-kem.com.ua/ua/shutdowns' },
  { id: 'kyiv-region', format: 'dtek', file: 'kyiv-region', officialUrl: 'https://www.dtek-krem.com.ua/ua/shutdowns' },
  { id: 'dnipro', format: 'dtek', file: 'dnipro', officialUrl: 'https://www.dtek-dnem.com.ua/ua/shutdowns' },
  { id: 'odesa', format: 'dtek', file: 'odesa', officialUrl: 'https://www.dtek-oem.com.ua/ua/shutdowns' },
  { id: 'cherkasy', format: 'oe', file: 'Cherkasyoblenergo', officialUrl: 'https://www.cherkasyoblenergo.com/' },
  { id: 'chernihiv', format: 'oe', file: 'Chernihivoblenergo', officialUrl: 'https://chernihivoblenergo.com.ua/' },
  { id: 'kharkiv', format: 'oe', file: 'Kharkivoblenerho', officialUrl: 'https://www.oblenergo.kharkov.ua/' },
  { id: 'khmelnytskyi', format: 'oe', file: 'Khmelnytskoblenerho', officialUrl: 'https://hoe.com.ua/' },
  { id: 'lviv', format: 'oe', file: 'Lvivoblenerho', officialUrl: 'https://poweron.loe.lviv.ua/' },
  { id: 'poltava', format: 'oe', file: 'Poltavaoblenergo', officialUrl: 'https://www.poe.pl.ua/' },
  { id: 'ivano-frankivsk', format: 'oe', file: 'Prykarpattiaoblenerho', officialUrl: 'https://oe.if.ua/' },
  { id: 'rivne', format: 'oe', file: 'Rivneoblenergo', officialUrl: 'https://www.roe.vsei.ua/' },
  { id: 'ternopil', format: 'oe', file: 'Ternopiloblenerho', officialUrl: 'https://www.toe.com.ua/' },
  { id: 'zakarpattia', format: 'oe', file: 'Zakarpattiaoblenerho', officialUrl: 'https://zakarpat.energy/' },
  { id: 'zaporizhzhia', format: 'oe', file: 'Zaporizhzhiaoblenergo', officialUrl: 'https://www.zoe.com.ua/' },
  { id: 'zhytomyr', format: 'oe', file: 'Zhytomyroblenergo', officialUrl: 'https://www.ztoe.com.ua/' },
];

export function findRegion(id: string): Region | undefined {
  return REGIONS.find((r) => r.id === id);
}
