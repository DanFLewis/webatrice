import { defaultMeta, serializeCod } from '@app/services';
import type { ParsedCard } from '@app/types';

import { kitCards, type PrereleaseKit } from './collation';

export const PRERELEASE_FORMAT = 'prerelease';

/** One row per printing, in the order the cards were opened. */
export function poolRows(kit: PrereleaseKit): ParsedCard[] {
  const rows = new Map<string, ParsedCard>();
  for (const card of kitCards(kit)) {
    const row = rows.get(card.scryfallId);
    if (row) {
      row.quantity += 1;
    } else {
      rows.set(card.scryfallId, {
        name: card.name,
        quantity: 1,
        category: 'sideboard',
        set: card.set.toUpperCase(),
        collectorNumber: card.collectorNumber,
        scryfallId: card.scryfallId,
      });
    }
  }
  return [...rows.values()];
}

/**
 * A `.cod` holding the whole opened pool in the sideboard, the way desktop
 * Cockatrice stores a sealed pool: the player builds by moving cards to main.
 */
export function sealedPoolCod(name: string, description: string, kit: PrereleaseKit): string {
  return serializeCod({
    name,
    meta: { ...defaultMeta(), description },
    cards: poolRows(kit),
    format: PRERELEASE_FORMAT,
  });
}
