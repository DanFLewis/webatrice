import { defaultMeta, serializeCod } from '@app/services';
import type { ParsedCard, PrereleasePoolMeta } from '@app/types';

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

/** What the kit held, by card name, for checking the deck against later (sealed validation). */
export function poolMeta(setCode: string, kit: PrereleaseKit): PrereleasePoolMeta {
  const pool: Record<string, number> = {};
  for (const card of kitCards(kit)) {
    pool[card.name] = (pool[card.name] ?? 0) + 1;
  }
  return { set: setCode.toLowerCase(), pool };
}

/**
 * A `.cod` holding the whole opened pool in the sideboard, the way desktop
 * Cockatrice stores a sealed pool: the player builds by moving cards to main.
 */
export function sealedPoolCod(name: string, description: string, kit: PrereleaseKit, setCode: string): string {
  return serializeCod({
    name,
    meta: { ...defaultMeta(), description, prerelease: poolMeta(setCode, kit) },
    cards: poolRows(kit),
    format: PRERELEASE_FORMAT,
  });
}
