import type { PrereleasePoolMeta } from '@app/types';

import type { CardLegality, DeckLegality } from '../deckLegality';
import type { DeckCard } from '../types';

/** Sealed deck minimum (main deck); there is no maximum. */
export const SEALED_MIN_MAIN = 40;

const BASIC_NAMES = new Set(['Plains', 'Island', 'Swamp', 'Mountain', 'Forest', 'Wastes']);

/** Basic lands are unlimited in sealed: any number may be added from outside the pool. */
export function isBasicLand(card: Pick<DeckCard, 'name' | 'typeLine'>): boolean {
  const name = card.name.replace(/^Snow-Covered /, '');
  return BASIC_NAMES.has(name) || /\bBasic\b.*\bLand\b/.test(card.typeLine ?? '');
}

export interface SealedLegality extends DeckLegality {
  /** Cards in the main deck, basics included. */
  mainCount: number;
}

/**
 * How many copies of each card were opened. A deck saved with its pool (`meta.prerelease`) is checked against that;
 * an older one counts what it holds now, main and sideboard together, so only the 40-card minimum can fail.
 */
export function openedCounts(cards: readonly DeckCard[], prerelease: PrereleasePoolMeta | undefined): Map<string, number> {
  const opened = new Map<string, number>();
  if (prerelease) {
    for (const [name, count] of Object.entries(prerelease.pool)) {
      opened.set(name, count);
    }
    return opened;
  }
  for (const card of cards) {
    opened.set(card.name, (opened.get(card.name) ?? 0) + card.quantity);
  }
  return opened;
}

/**
 * Sealed deck rules (CR 100.2b): the main deck has at least 40 cards, every non-basic in it comes from the pool,
 * with no more copies than were opened, and basic lands are unlimited. Sideboard rows are the unused pool.
 */
export function sealedLegality(cards: readonly DeckCard[], prerelease: PrereleasePoolMeta | undefined): SealedLegality {
  const opened = openedCounts(cards, prerelease);
  const inMain = new Map<string, number>();
  let mainCount = 0;
  for (const card of cards) {
    if (card.category === 'main') {
      mainCount += card.quantity;
      inMain.set(card.name, (inMain.get(card.name) ?? 0) + card.quantity);
    }
  }
  const rows: CardLegality[] = cards.map((card) => {
    if (card.category !== 'main' || isBasicLand(card)) {
      return { status: 'legal' };
    }
    const max = opened.get(card.name) ?? 0;
    if (max === 0) {
      return { status: 'illegal', reason: 'notInPool' };
    }
    return (inMain.get(card.name) ?? 0) > max ? { status: 'illegal', reason: 'tooMany', max } : { status: 'legal' };
  });
  const illegalCount = rows.filter((r) => r.status === 'illegal').length;
  const status = cards.length === 0 ? 'none' : illegalCount > 0 || mainCount < SEALED_MIN_MAIN ? 'illegal' : 'legal';
  return { rows, status, illegalCount, unknownCount: 0, mainCount };
}
