import { artPackPrintingsOf, getArtPacks, type ArtPackIndex } from '../artPacks';
import { fetchAllPrintings, lookupCard, type PrintingSummary } from '../cards';

export interface CardPrintingsResult {
  /** The card's name as the catalog spells it; the asked-for name when nothing better is known. */
  canonicalName: string;
  /** The deployment's art-pack printings first, then Scryfall's (or the local catalog's when Scryfall has none). */
  printings: PrintingSummary[];
  /** The art packs, so callers can tell a pack printing from a Scryfall one. */
  packs: ArtPackIndex;
}

/** Every printing of a card a player can choose from. Throws on a network failure; aborts quietly with the signal. */
export async function loadCardPrintings(cardName: string, signal?: AbortSignal): Promise<CardPrintingsResult> {
  const scryfall = await fetchAllPrintings(cardName, signal);
  let canonicalName = cardName;
  let resolved: PrintingSummary[];
  if (scryfall.length > 0) {
    resolved = scryfall;
    canonicalName = scryfall[0].name ?? cardName;
  } else {
    const local = await lookupCard(cardName, signal);
    resolved = local.printings;
    canonicalName = local.name ?? cardName;
  }
  const packs = await getArtPacks();
  const packPrintings = artPackPrintingsOf(cardName, packs)
    .filter((p) => !resolved.some((known) => known.scryfallId === p.scryfallId));
  return { canonicalName, printings: [...packPrintings, ...resolved], packs };
}
