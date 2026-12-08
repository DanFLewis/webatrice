import { ScryfallImageSize } from '@cockatrice/datatrice';

import { getScryfallUrlByExactName, getScryfallUrlById, isScryfallId } from '../scryfall';

/**
 * ART-PACKS: custom card art the deployment serves to every player.
 *
 * The server sends each card's printing id (the deck's `uuid`) to everyone at the table. A Scryfall id draws the
 * Scryfall printing, as before. Any other id is looked up in the art packs listed by `art-packs/index.json` next to
 * the app: Cockatrice card XML files whose `<set uuid="…" picURL="…">` printings name the image for that id. So a
 * player who pins a pack printing in their deck is seen with that art by everyone, and nobody else's cards change:
 * a pack never takes part in set priority.
 */
export type ArtPackIndex = ReadonlyMap<string, string>;

/** The printing ids and absolute image URLs of one pack's XML; a relative picURL is relative to the XML file. */
export function parseArtPack(xml: string, xmlUrl: string): Map<string, string> {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const out = new Map<string, string>();
  if (doc.getElementsByTagName('parsererror').length) {
    return out;
  }
  for (const printing of Array.from(doc.getElementsByTagName('set'))) {
    const id = printing.getAttribute('uuid')?.trim();
    const pic = printing.getAttribute('picURL')?.trim() || printing.getAttribute('picurl')?.trim();
    if (!id || !pic || isScryfallId(id)) {
      continue; // a pack can't redraw a real Scryfall printing
    }
    try {
      out.set(id, new URL(pic, xmlUrl).href);
    } catch {
      // an unusable picURL leaves that printing out
    }
  }
  return out;
}

async function fetchText(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { cache: 'no-cache' });
    return res.ok ? await res.text() : null;
  } catch {
    return null;
  }
}

/** Every pack the deployment lists; none (no index, a bad index, an unreachable pack) is not an error. */
export async function loadArtPacks(baseUrl: string): Promise<ArtPackIndex> {
  const indexUrl = new URL('art-packs/index.json', baseUrl).href;
  const index = await fetchText(indexUrl);
  const out = new Map<string, string>();
  if (!index) {
    return out;
  }
  let packs: unknown;
  try {
    packs = (JSON.parse(index) as { packs?: unknown }).packs;
  } catch {
    return out;
  }
  if (!Array.isArray(packs)) {
    return out;
  }
  const files = packs.filter((p): p is string => typeof p === 'string');
  const loaded = await Promise.all(files.map(async (file) => {
    const xmlUrl = new URL(file, indexUrl).href;
    const xml = await fetchText(xmlUrl);
    return xml ? parseArtPack(xml, xmlUrl) : new Map<string, string>();
  }));
  for (const pack of loaded) {
    for (const [id, url] of pack) {
      if (!out.has(id)) {
        out.set(id, url); // the first pack listed wins
      }
    }
  }
  return out;
}

/** The pack image for a printing id. */
export function artPackUrl(id: string | undefined, packs: ArtPackIndex | undefined): string | undefined {
  return id ? packs?.get(id) : undefined;
}

/**
 * The image for a card known by printing id and name: the art pack's image for a pack printing, else Scryfall's by
 * id, else (an id Scryfall can't know, from a pack this deployment doesn't serve) Scryfall's by name.
 */
export function cardImageUrlByIdOrExactName(
  card: { scryfallId?: string; name: string },
  size: ScryfallImageSize,
  packs?: ArtPackIndex,
): string {
  const id = card.scryfallId?.trim();
  if (id) {
    const packUrl = artPackUrl(id, packs);
    if (packUrl) {
      return packUrl;
    }
    if (isScryfallId(id) || !card.name) {
      return getScryfallUrlById(id, size);
    }
  }
  return getScryfallUrlByExactName(card.name, size);
}

/** As {@link cardImageUrlByIdOrExactName} for a printing id alone. */
export function cardImageUrlById(
  id: string,
  size: ScryfallImageSize,
  name?: string,
  packs?: ArtPackIndex,
): string {
  return cardImageUrlByIdOrExactName({ scryfallId: id, name: name ?? '' }, size, packs);
}
