import { formatTime, MINUTES_PER_DAY, parseTime } from './time';
import type { OutageSlot, SlotType } from './types';

/** Стан пів години: світло є / немає / можливо немає. */
export type HalfState = 'on' | SlotType;

export const HALVES_PER_DAY = 48;
const HALF = 30;

/** 48 станів по 30 хв → злиті інтервали відключень. */
export function halvesToSlots(halves: readonly HalfState[]): OutageSlot[] {
  const slots: OutageSlot[] = [];
  let i = 0;
  while (i < halves.length) {
    const state = halves[i];
    let j = i + 1;
    while (j < halves.length && halves[j] === state) j++;
    if (state !== 'on') slots.push({ start: formatTime(i * HALF), end: formatTime(j * HALF), type: state });
    i = j;
  }
  return slots;
}

/** Інтервали → 48 станів. Межі округлюються до 30 хв назовні; 'off' переважає 'maybe'. */
export function slotsToHalves(slots: readonly OutageSlot[]): HalfState[] {
  const halves: HalfState[] = Array.from({ length: HALVES_PER_DAY }, () => 'on');
  for (const slot of slots) {
    const start = Math.floor(parseTime(slot.start) / HALF);
    const end = Math.ceil(parseTime(slot.end) / HALF);
    for (let k = Math.max(0, start); k < Math.min(HALVES_PER_DAY, end); k++) {
      if (halves[k] !== 'off') halves[k] = slot.type;
    }
  }
  return halves;
}

/** Хвилини доби, коли світла немає (off) або можливо немає (maybe). */
export function outageMinutes(slots: readonly OutageSlot[], type: SlotType = 'off'): number {
  return slots
    .filter((s) => s.type === type)
    .reduce((sum, s) => sum + Math.max(0, parseTime(s.end) - parseTime(s.start)), 0);
}

export { MINUTES_PER_DAY };
