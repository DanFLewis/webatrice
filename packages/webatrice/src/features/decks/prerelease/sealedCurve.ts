import { primaryType, type DeckCard } from '../types';

export type ShapeVerdict = 'under' | 'ok' | 'over';

export interface ShapeLine {
  /** i18n-free key: `lands`, `spells`, `creatures`, or a mana value bucket `1`…`5`, `6+`. */
  key: string;
  count: number;
  min: number;
  max: number;
  verdict: ShapeVerdict;
}

export interface SealedShape {
  totals: ShapeLine[];
  curve: ShapeLine[];
}

/** The usual 40-card sealed shape: about 17 lands and 23 spells, 15–17 creatures. Advice only. */
const TOTAL_TARGETS: readonly { key: 'lands' | 'spells' | 'creatures'; min: number; max: number }[] = [
  { key: 'lands', min: 16, max: 18 },
  { key: 'spells', min: 22, max: 24 },
  { key: 'creatures', min: 15, max: 17 },
];

/** Spells by mana value 1…6+ (mana value 0 counts with 1). */
const CURVE_TARGETS: readonly { key: string; min: number; max: number }[] = [
  { key: '1', min: 1, max: 2 },
  { key: '2', min: 4, max: 5 },
  { key: '3', min: 4, max: 5 },
  { key: '4', min: 3, max: 4 },
  { key: '5', min: 2, max: 3 },
  { key: '6+', min: 1, max: 2 },
];

function verdict(count: number, min: number, max: number): ShapeVerdict {
  return count < min ? 'under' : count > max ? 'over' : 'ok';
}

function curveBucket(cmc: number | undefined): number {
  return Math.min(5, Math.max(0, Math.floor(cmc ?? 0) - 1));
}

/** How the main deck compares to the usual sealed shape. */
export function sealedShape(cards: readonly DeckCard[]): SealedShape {
  let lands = 0;
  let spells = 0;
  let creatures = 0;
  const curve = CURVE_TARGETS.map(() => 0);
  for (const card of cards) {
    if (card.category !== 'main') {
      continue;
    }
    const type = primaryType(card.typeLine);
    if (type === 'Land') {
      lands += card.quantity;
      continue;
    }
    spells += card.quantity;
    if (/creature/i.test(card.typeLine ?? '')) {
      creatures += card.quantity;
    }
    curve[curveBucket(card.cmc)] += card.quantity;
  }
  const counts = { lands, spells, creatures };
  return {
    totals: TOTAL_TARGETS.map((t) => ({ ...t, count: counts[t.key], verdict: verdict(counts[t.key], t.min, t.max) })),
    curve: CURVE_TARGETS.map((t, i) => ({ ...t, count: curve[i], verdict: verdict(curve[i], t.min, t.max) })),
  };
}
