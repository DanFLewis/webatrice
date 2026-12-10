import { rethrowCancellationOrRateLimit } from '../../../services/scryfall/scheduler';

import type { SealedCard } from './collation';
import { PrereleaseDataError, searchAll, toSealedCard, type ScryfallPoolCard } from './setPool';

/** The five basics the sealed panel offers, in WUBRG order. */
export const BASIC_LANDS = ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'] as const;
export type BasicLandName = (typeof BASIC_LANDS)[number];

export type BasicPrintings = Record<BasicLandName, SealedCard[]>;

/**
 * Every printing of each basic in the set, full-art included (#266: basics come from the event set's own printings).
 * The regular (non-full-art) printings come first, so the first entry is the default.
 */
export function groupBasicPrintings(cards: readonly ScryfallPoolCard[]): BasicPrintings {
  const out = Object.fromEntries(BASIC_LANDS.map((name) => [name, [] as SealedCard[]])) as BasicPrintings;
  for (const raw of cards) {
    const card = toSealedCard({ ...raw, rarity: 'common' });
    if (card && (BASIC_LANDS as readonly string[]).includes(card.name)) {
      out[card.name as BasicLandName].push(card);
    }
  }
  for (const name of BASIC_LANDS) {
    out[name].sort((a, b) => Number(a.fullArt ?? false) - Number(b.fullArt ?? false));
  }
  return out;
}

export async function fetchBasicPrintings(setCode: string, signal?: AbortSignal): Promise<BasicPrintings> {
  try {
    return groupBasicPrintings(await searchAll(`e:${setCode.toLowerCase()} t:basic`, signal, 'prints'));
  } catch (error) {
    rethrowCancellationOrRateLimit(error);
    throw error instanceof PrereleaseDataError ? error : new PrereleaseDataError(String(error));
  }
}
