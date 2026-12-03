/** SPEC §2.4 — нормалізований формат усередині програми. */
export type SlotType = 'off' | 'maybe';

/** "HH:mm", Europe/Kyiv; end може бути "24:00". */
export interface OutageSlot {
  start: string;
  end: string;
  type: SlotType;
}

export interface DaySchedule {
  /** YYYY-MM-DD (київська дата). */
  date: string;
  slots: OutageSlot[];
}

/** День тижневого шаблону: 1 = понеділок … 7 = неділя. */
export interface WeekdaySchedule {
  weekday: number;
  slots: OutageSlot[];
}

export type ScheduleSource = 'community' | 'mirror' | 'manual';

export interface GroupSchedule {
  /** Наш id області (src/schedule/regions.ts). */
  regionId: string;
  /** "1.1" … */
  group: string;
  /** Сьогодні, завтра (якщо є). */
  days: DaySchedule[];
  /** Шаблон Пн–Нд, якщо джерело дає. */
  weeklyPreset?: WeekdaySchedule[];
  source: ScheduleSource;
  /** ISO */
  sourceUpdatedAt: string;
  /** ISO */
  fetchedAt: string;
}

export interface GroupData {
  days: DaySchedule[];
  weeklyPreset?: WeekdaySchedule[];
}

/** Графік усієї області: кешуємо цілим, щоб зміна черги працювала офлайн. */
export interface RegionSchedule {
  regionId: string;
  groups: Record<string, GroupData>;
  source: ScheduleSource;
  sourceUpdatedAt: string;
  fetchedAt: string;
  /** Повідомлення джерела (напр., «діють стабілізаційні відключення»). */
  attention?: string;
}
