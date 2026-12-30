import type { InspirationItem } from '../types/ledger';
import { INSPIRATIONS_PART_1 } from './inspirationsPart1';
import { INSPIRATIONS_PART_2 } from './inspirationsPart2';

const INSPIRATION_MAP = new Map<number, InspirationItem>();

for (const [number, theme, quote] of [...INSPIRATIONS_PART_1, ...INSPIRATIONS_PART_2]) {
  INSPIRATION_MAP.set(number, { number, theme, quote });
}

export function getInspiration(num: number): InspirationItem {
  const found = INSPIRATION_MAP.get(num);
  if (found) return found;
  return {
    number: num,
    theme: 'Steady Step',
    quote: 'Every deliberate taka placed aside builds quieter mornings ahead.',
  };
}

export function getAllInspirationsCount(): number {
  return INSPIRATION_MAP.size;
}
